import axios, { AxiosInstance } from 'axios';
import { logger } from '../utils/logger';

export interface BattleMetricsConfig {
  apiToken: string;
  baseUrl?: string;
}

export interface BMServer {
  id: string;
  name: string;
  ip: string;
  port: number;
  players: number;
  maxPlayers: number;
  status: string;
  country: string;
}

export interface BMPlayer {
  id: string;
  name: string;
  identifiers: Array<{
    type: string;
    identifier: string;
    metadata?: any;
  }>;
  lastSeen: string;
}

export interface BMBan {
  id: string;
  reason: string;
  timestamp: string;
  expires: string | null;
  identifiers: string[];
}

/**
 * BattleMetrics API Client
 * https://www.battlemetrics.com/developers/documentation
 */
export class BattleMetricsClient {
  private config: BattleMetricsConfig;
  private client: AxiosInstance;

  constructor(config: BattleMetricsConfig) {
    this.config = config;
    this.client = axios.create({
      baseURL: config.baseUrl || 'https://api.battlemetrics.com',
      headers: {
        'Authorization': `Bearer ${config.apiToken}`,
        'Content-Type': 'application/json'
      },
      timeout: 10000
    });
  }

  /**
   * Get server information by ID
   */
  async getServer(serverId: string): Promise<BMServer> {
    try {
      const response = await this.client.get(`/servers/${serverId}`);
      const data = response.data.data;
      
      return {
        id: data.id,
        name: data.attributes.name,
        ip: data.attributes.ip,
        port: data.attributes.port,
        players: data.attributes.players,
        maxPlayers: data.attributes.maxPlayers,
        status: data.attributes.status,
        country: data.attributes.country
      };
    } catch (error: any) {
      logger.error('Failed to get server info:', error.message);
      throw error;
    }
  }

  /**
   * Search for servers
   */
  async searchServers(query: string, game?: string): Promise<BMServer[]> {
    try {
      const params: any = {
        'filter[search]': query
      };
      
      if (game) {
        params['filter[game]'] = game;
      }

      const response = await this.client.get('/servers', { params });
      
      return response.data.data.map((server: any) => ({
        id: server.id,
        name: server.attributes.name,
        ip: server.attributes.ip,
        port: server.attributes.port,
        players: server.attributes.players,
        maxPlayers: server.attributes.maxPlayers,
        status: server.attributes.status,
        country: server.attributes.country
      }));
    } catch (error: any) {
      logger.error('Failed to search servers:', error.message);
      throw error;
    }
  }

  /**
   * Get players on a server
   */
  async getServerPlayers(serverId: string): Promise<BMPlayer[]> {
    try {
      const response = await this.client.get(`/servers/${serverId}/relationships/players`);
      
      return response.data.data.map((player: any) => ({
        id: player.id,
        name: player.attributes.name,
        identifiers: player.attributes.identifiers || [],
        lastSeen: player.attributes.lastSeen
      }));
    } catch (error: any) {
      logger.error('Failed to get server players:', error.message);
      throw error;
    }
  }

  /**
   * Get player information
   */
  async getPlayer(playerId: string): Promise<BMPlayer> {
    try {
      const response = await this.client.get(`/players/${playerId}`);
      const data = response.data.data;
      
      return {
        id: data.id,
        name: data.attributes.name,
        identifiers: data.attributes.identifiers || [],
        lastSeen: data.attributes.lastSeen
      };
    } catch (error: any) {
      logger.error('Failed to get player info:', error.message);
      throw error;
    }
  }

  /**
   * Search for a player by name or identifier
   */
  async searchPlayers(query: string, serverId?: string): Promise<BMPlayer[]> {
    try {
      const params: any = {
        'filter[search]': query
      };

      if (serverId) {
        params['filter[servers]'] = serverId;
      }

      const response = await this.client.get('/players', { params });
      
      return response.data.data.map((player: any) => ({
        id: player.id,
        name: player.attributes.name,
        identifiers: player.attributes.identifiers || [],
        lastSeen: player.attributes.lastSeen
      }));
    } catch (error: any) {
      logger.error('Failed to search players:', error.message);
      throw error;
    }
  }

  /**
   * Get ban list for an organization
   */
  async getBanList(organizationId: string): Promise<BMBan[]> {
    try {
      const response = await this.client.get(`/bans`, {
        params: {
          'filter[organization]': organizationId
        }
      });
      
      return response.data.data.map((ban: any) => ({
        id: ban.id,
        reason: ban.attributes.reason,
        timestamp: ban.attributes.timestamp,
        expires: ban.attributes.expires,
        identifiers: ban.attributes.identifiers || []
      }));
    } catch (error: any) {
      logger.error('Failed to get ban list:', error.message);
      throw error;
    }
  }

  /**
   * Create a ban
   */
  async createBan(
    organizationId: string,
    identifiers: string[],
    reason: string,
    note?: string,
    expires?: string
  ): Promise<BMBan> {
    try {
      const response = await this.client.post('/bans', {
        data: {
          type: 'ban',
          attributes: {
            identifiers,
            reason,
            note,
            expires
          },
          relationships: {
            organization: {
              data: {
                type: 'organization',
                id: organizationId
              }
            }
          }
        }
      });

      const data = response.data.data;
      return {
        id: data.id,
        reason: data.attributes.reason,
        timestamp: data.attributes.timestamp,
        expires: data.attributes.expires,
        identifiers: data.attributes.identifiers || []
      };
    } catch (error: any) {
      logger.error('Failed to create ban:', error.message);
      throw error;
    }
  }

  /**
   * Get activity log for a server
   */
  async getServerActivity(serverId: string, limit: number = 100): Promise<any[]> {
    try {
      const response = await this.client.get(`/activity`, {
        params: {
          'filter[servers]': serverId,
          'page[size]': limit
        }
      });
      
      return response.data.data;
    } catch (error: any) {
      logger.error('Failed to get server activity:', error.message);
      throw error;
    }
  }

  /**
   * Get organization information
   */
  async getOrganization(organizationId: string): Promise<any> {
    try {
      const response = await this.client.get(`/organizations/${organizationId}`);
      return response.data.data;
    } catch (error: any) {
      logger.error('Failed to get organization:', error.message);
      throw error;
    }
  }
}
