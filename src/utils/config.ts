import * as fs from 'fs';
import * as path from 'path';
import { logger } from './logger';

export interface ServerConfig {
  name: string;
  host: string;
  port: number;
  password: string;
  battlemetricsId?: string;
}

export interface AppConfig {
  battlemetrics?: {
    apiToken: string;
    organizationId?: string;
  };
  servers: ServerConfig[];
  dataExport?: {
    enabled: boolean;
    format: 'json' | 'csv' | 'both';
    directory: string;
  };
}

const DEFAULT_CONFIG: AppConfig = {
  servers: [],
  dataExport: {
    enabled: true,
    format: 'json',
    directory: './data'
  }
};

/**
 * Configuration manager for the application
 */
export class ConfigManager {
  private configPath: string;
  private config: AppConfig;

  constructor(configPath?: string) {
    this.configPath = configPath || path.join(process.cwd(), 'config.json');
    this.config = this.loadConfig();
  }

  /**
   * Load configuration from file
   */
  private loadConfig(): AppConfig {
    try {
      if (fs.existsSync(this.configPath)) {
        const data = fs.readFileSync(this.configPath, 'utf8');
        const config = JSON.parse(data);
        logger.info(`Configuration loaded from ${this.configPath}`);
        return { ...DEFAULT_CONFIG, ...config };
      } else {
        logger.warn(`Config file not found at ${this.configPath}, using defaults`);
        return DEFAULT_CONFIG;
      }
    } catch (error: any) {
      logger.error(`Failed to load config: ${error.message}`);
      return DEFAULT_CONFIG;
    }
  }

  /**
   * Save configuration to file
   */
  saveConfig(config?: AppConfig): void {
    try {
      const configToSave = config || this.config;
      fs.writeFileSync(
        this.configPath,
        JSON.stringify(configToSave, null, 2),
        'utf8'
      );
      logger.info(`Configuration saved to ${this.configPath}`);
      if (config) {
        this.config = config;
      }
    } catch (error: any) {
      logger.error(`Failed to save config: ${error.message}`);
      throw error;
    }
  }

  /**
   * Get current configuration
   */
  getConfig(): AppConfig {
    return this.config;
  }

  /**
   * Add a server to the configuration
   */
  addServer(server: ServerConfig): void {
    this.config.servers.push(server);
    this.saveConfig();
  }

  /**
   * Remove a server from the configuration
   */
  removeServer(name: string): void {
    this.config.servers = this.config.servers.filter(s => s.name !== name);
    this.saveConfig();
  }

  /**
   * Get server by name
   */
  getServer(name: string): ServerConfig | undefined {
    return this.config.servers.find(s => s.name === name);
  }

  /**
   * Get all servers
   */
  getServers(): ServerConfig[] {
    return this.config.servers;
  }

  /**
   * Set BattleMetrics configuration
   */
  setBattleMetricsConfig(apiToken: string, organizationId?: string): void {
    this.config.battlemetrics = {
      apiToken,
      organizationId
    };
    this.saveConfig();
  }

  /**
   * Create example configuration file
   */
  static createExampleConfig(filePath: string): void {
    const exampleConfig: AppConfig = {
      battlemetrics: {
        apiToken: 'your_battlemetrics_api_token_here',
        organizationId: 'your_organization_id_here'
      },
      servers: [
        {
          name: 'My Arma Server',
          host: '127.0.0.1',
          port: 2302,
          password: 'rcon_password_here',
          battlemetricsId: 'battlemetrics_server_id_here'
        }
      ],
      dataExport: {
        enabled: true,
        format: 'both',
        directory: './data'
      }
    };

    fs.writeFileSync(
      filePath,
      JSON.stringify(exampleConfig, null, 2),
      'utf8'
    );
    logger.info(`Example configuration created at ${filePath}`);
  }
}
