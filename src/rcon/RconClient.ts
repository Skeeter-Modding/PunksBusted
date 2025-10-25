import * as net from 'net';
import * as dgram from 'dgram';
import { EventEmitter } from 'events';
import { logger } from '../utils/logger';

export interface RconConfig {
  host: string;
  port: number;
  password: string;
  timeout?: number;
}

export interface PlayerInfo {
  id: string;
  name: string;
  ip: string;
  guid: string;
  beGuid: string;
  ping: number;
  uptime: number;
}

/**
 * RCON Client for Arma Reforger
 * Implements the BattlEye RCON protocol
 */
export class RconClient extends EventEmitter {
  private config: RconConfig;
  private socket: dgram.Socket | null = null;
  private connected: boolean = false;
  private sequenceNum: number = 0;
  private loginSequence: number = 0;
  private authenticated: boolean = false;
  private responseCallbacks: Map<number, (data: Buffer) => void> = new Map();
  private timeout: number;

  constructor(config: RconConfig) {
    super();
    this.config = config;
    this.timeout = config.timeout || 5000;
  }

  /**
   * Connect to the RCON server
   */
  async connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.socket = dgram.createSocket('udp4');
      
      this.socket.on('message', (msg) => this.handleMessage(msg));
      this.socket.on('error', (err) => {
        logger.error('RCON socket error:', err);
        this.emit('error', err);
      });

      // Send login packet
      this.sendLogin()
        .then(() => {
          this.connected = true;
          this.authenticated = true;
          logger.info(`Connected to RCON server at ${this.config.host}:${this.config.port}`);
          resolve();
        })
        .catch(reject);
    });
  }

  /**
   * Send login packet
   */
  private async sendLogin(): Promise<void> {
    return new Promise((resolve, reject) => {
      const password = Buffer.from(this.config.password, 'utf8');
      const packet = Buffer.alloc(password.length + 7);
      
      // BattlEye RCON protocol header
      packet.writeUInt8(0x42, 0); // 'B'
      packet.writeUInt8(0x45, 1); // 'E'
      packet.writeUInt32LE(0xFFFFFFFF, 2); // CRC32 placeholder (should calculate)
      packet.writeUInt8(0x00, 6); // Login packet type
      password.copy(packet, 7);

      const timeout = setTimeout(() => {
        reject(new Error('Login timeout'));
      }, this.timeout);

      // Set up one-time response handler for login
      this.once('loginResponse', (success: boolean) => {
        clearTimeout(timeout);
        if (success) {
          resolve();
        } else {
          reject(new Error('Authentication failed'));
        }
      });

      this.socket!.send(packet, this.config.port, this.config.host, (err) => {
        if (err) {
          clearTimeout(timeout);
          reject(err);
        }
      });
    });
  }

  /**
   * Handle incoming messages
   */
  private handleMessage(msg: Buffer): void {
    if (msg.length < 6) return;

    const type = msg.readUInt8(6);

    // Login response
    if (type === 0x00) {
      const success = msg.readUInt8(7) === 0x01;
      this.emit('loginResponse', success);
      return;
    }

    // Command response
    if (type === 0x01) {
      const sequence = msg.readUInt8(7);
      const data = msg.slice(8);
      
      const callback = this.responseCallbacks.get(sequence);
      if (callback) {
        callback(data);
        this.responseCallbacks.delete(sequence);
      }
      return;
    }

    // Server message (broadcast)
    if (type === 0x02) {
      const message = msg.slice(8).toString('utf8');
      this.emit('message', message);
      logger.debug('Server message:', message);
    }
  }

  /**
   * Send RCON command
   */
  async sendCommand(command: string): Promise<string> {
    if (!this.connected || !this.authenticated) {
      throw new Error('Not connected or authenticated');
    }

    return new Promise((resolve, reject) => {
      const seq = this.getNextSequence();
      const cmdBuffer = Buffer.from(command, 'utf8');
      const packet = Buffer.alloc(cmdBuffer.length + 8);

      // Build packet
      packet.writeUInt8(0x42, 0); // 'B'
      packet.writeUInt8(0x45, 1); // 'E'
      packet.writeUInt32LE(0xFFFFFFFF, 2); // CRC32 placeholder
      packet.writeUInt8(0x01, 6); // Command packet type
      packet.writeUInt8(seq, 7); // Sequence number
      cmdBuffer.copy(packet, 8);

      const timeout = setTimeout(() => {
        this.responseCallbacks.delete(seq);
        reject(new Error(`Command timeout: ${command}`));
      }, this.timeout);

      // Set up response handler
      this.responseCallbacks.set(seq, (data: Buffer) => {
        clearTimeout(timeout);
        resolve(data.toString('utf8'));
      });

      this.socket!.send(packet, this.config.port, this.config.host, (err) => {
        if (err) {
          clearTimeout(timeout);
          this.responseCallbacks.delete(seq);
          reject(err);
        }
      });
    });
  }

  /**
   * Get list of players with their information
   */
  async getPlayers(): Promise<PlayerInfo[]> {
    const response = await this.sendCommand('players');
    return this.parsePlayers(response);
  }

  /**
   * Parse players list from RCON response
   */
  private parsePlayers(response: string): PlayerInfo[] {
    const players: PlayerInfo[] = [];
    const lines = response.split('\n').filter(line => line.trim());

    for (const line of lines) {
      // Parse player line format (varies by server)
      // Example: "0  192.168.1.1:2302  0  12345678901234567890 (OK) PlayerName"
      const match = line.match(/(\d+)\s+([\d.]+):(\d+)\s+(\d+)\s+([a-f0-9]+)\s+\(([^)]+)\)\s+(.+)/i);
      
      if (match) {
        players.push({
          id: match[1],
          ip: match[2],
          guid: match[5],
          beGuid: match[5], // In Arma Reforger, GUID and BE GUID are often the same
          name: match[7].trim(),
          ping: parseInt(match[4]),
          uptime: 0 // Would need additional command to get this
        });
      }
    }

    return players;
  }

  /**
   * Get all GUIDs from the server
   */
  async getGUIDs(): Promise<string[]> {
    const players = await this.getPlayers();
    return players.map(p => p.guid);
  }

  /**
   * Get all BattlEye GUIDs from the server
   */
  async getBEGUIDs(): Promise<string[]> {
    const players = await this.getPlayers();
    return players.map(p => p.beGuid);
  }

  /**
   * Get all IP addresses from the server
   */
  async getIPs(): Promise<string[]> {
    const players = await this.getPlayers();
    return players.map(p => p.ip);
  }

  /**
   * Execute ban command
   */
  async banPlayer(identifier: string, duration: number = 0, reason: string = ''): Promise<string> {
    let cmd = `ban ${identifier}`;
    if (duration > 0) cmd += ` ${duration}`;
    if (reason) cmd += ` ${reason}`;
    return this.sendCommand(cmd);
  }

  /**
   * Execute kick command
   */
  async kickPlayer(identifier: string, reason: string = ''): Promise<string> {
    let cmd = `kick ${identifier}`;
    if (reason) cmd += ` ${reason}`;
    return this.sendCommand(cmd);
  }

  /**
   * Get next sequence number
   */
  private getNextSequence(): number {
    this.sequenceNum = (this.sequenceNum + 1) % 256;
    return this.sequenceNum;
  }

  /**
   * Disconnect from the RCON server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
    this.connected = false;
    this.authenticated = false;
    this.responseCallbacks.clear();
    logger.info('Disconnected from RCON server');
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.connected && this.authenticated;
  }
}
