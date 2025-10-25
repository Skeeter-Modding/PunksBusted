import * as fs from 'fs';
import * as path from 'path';
import { RconClient, PlayerInfo } from '../rcon/RconClient';
import { BattleMetricsClient, BMPlayer } from '../battlemetrics/BattleMetricsClient';
import { ConfigManager, ServerConfig } from '../utils/config';
import { logger } from '../utils/logger';

export interface CollectedData {
  timestamp: string;
  serverName: string;
  players: PlayerInfo[];
  battlemetricsData?: {
    server: any;
    players: BMPlayer[];
    activity: any[];
  };
}

/**
 * Data collector that aggregates information from RCON and BattleMetrics
 */
export class DataCollector {
  private configManager: ConfigManager;
  private battlemetricsClient?: BattleMetricsClient;

  constructor(configManager: ConfigManager) {
    this.configManager = configManager;
    
    const config = configManager.getConfig();
    if (config.battlemetrics?.apiToken) {
      this.battlemetricsClient = new BattleMetricsClient({
        apiToken: config.battlemetrics.apiToken
      });
    }
  }

  /**
   * Collect data from a single server
   */
  async collectFromServer(serverConfig: ServerConfig): Promise<CollectedData> {
    logger.info(`Collecting data from server: ${serverConfig.name}`);
    
    const rconClient = new RconClient({
      host: serverConfig.host,
      port: serverConfig.port,
      password: serverConfig.password
    });

    try {
      await rconClient.connect();
      const players = await rconClient.getPlayers();
      
      const data: CollectedData = {
        timestamp: new Date().toISOString(),
        serverName: serverConfig.name,
        players
      };

      // Fetch BattleMetrics data if available
      if (this.battlemetricsClient && serverConfig.battlemetricsId) {
        try {
          const server = await this.battlemetricsClient.getServer(serverConfig.battlemetricsId);
          const bmPlayers = await this.battlemetricsClient.getServerPlayers(serverConfig.battlemetricsId);
          const activity = await this.battlemetricsClient.getServerActivity(serverConfig.battlemetricsId, 50);
          
          data.battlemetricsData = {
            server,
            players: bmPlayers,
            activity
          };
        } catch (error: any) {
          logger.error(`Failed to fetch BattleMetrics data: ${error.message}`);
        }
      }

      return data;
    } finally {
      rconClient.disconnect();
    }
  }

  /**
   * Collect data from all configured servers
   */
  async collectFromAllServers(): Promise<CollectedData[]> {
    const servers = this.configManager.getServers();
    const results: CollectedData[] = [];

    for (const server of servers) {
      try {
        const data = await this.collectFromServer(server);
        results.push(data);
      } catch (error: any) {
        logger.error(`Failed to collect data from ${server.name}: ${error.message}`);
      }
    }

    return results;
  }

  /**
   * Export collected data to file
   */
  async exportData(data: CollectedData[], format: 'json' | 'csv' | 'both' = 'json'): Promise<void> {
    const config = this.configManager.getConfig();
    const exportDir = config.dataExport?.directory || './data';

    // Create export directory if it doesn't exist
    if (!fs.existsSync(exportDir)) {
      fs.mkdirSync(exportDir, { recursive: true });
    }

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

    // Export as JSON
    if (format === 'json' || format === 'both') {
      const jsonPath = path.join(exportDir, `export-${timestamp}.json`);
      fs.writeFileSync(jsonPath, JSON.stringify(data, null, 2), 'utf8');
      logger.info(`Data exported to JSON: ${jsonPath}`);
    }

    // Export as CSV
    if (format === 'csv' || format === 'both') {
      const csvPath = path.join(exportDir, `export-${timestamp}.csv`);
      const csv = this.convertToCSV(data);
      fs.writeFileSync(csvPath, csv, 'utf8');
      logger.info(`Data exported to CSV: ${csvPath}`);
    }
  }

  /**
   * Convert collected data to CSV format
   */
  private convertToCSV(data: CollectedData[]): string {
    const headers = ['Timestamp', 'Server', 'Player ID', 'Player Name', 'IP', 'GUID', 'BE GUID', 'Ping'];
    const rows: string[] = [headers.join(',')];

    for (const serverData of data) {
      for (const player of serverData.players) {
        rows.push([
          serverData.timestamp,
          serverData.serverName,
          player.id,
          `"${player.name}"`,
          player.ip,
          player.guid,
          player.beGuid,
          player.ping.toString()
        ].join(','));
      }
    }

    return rows.join('\n');
  }

  /**
   * Get unique IPs from collected data
   */
  getUniqueIPs(data: CollectedData[]): string[] {
    const ips = new Set<string>();
    for (const serverData of data) {
      for (const player of serverData.players) {
        ips.add(player.ip);
      }
    }
    return Array.from(ips);
  }

  /**
   * Get unique GUIDs from collected data
   */
  getUniqueGUIDs(data: CollectedData[]): string[] {
    const guids = new Set<string>();
    for (const serverData of data) {
      for (const player of serverData.players) {
        guids.add(player.guid);
      }
    }
    return Array.from(guids);
  }

  /**
   * Get unique BE GUIDs from collected data
   */
  getUniqueBEGUIDs(data: CollectedData[]): string[] {
    const beGuids = new Set<string>();
    for (const serverData of data) {
      for (const player of serverData.players) {
        beGuids.add(player.beGuid);
      }
    }
    return Array.from(beGuids);
  }

  /**
   * Search for a player across all servers
   */
  async searchPlayer(query: string): Promise<any> {
    if (!this.battlemetricsClient) {
      throw new Error('BattleMetrics client not configured');
    }

    const players = await this.battlemetricsClient.searchPlayers(query);
    return players;
  }
}
