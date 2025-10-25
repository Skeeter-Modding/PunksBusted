#!/usr/bin/env node

import { Command } from 'commander';
import { ConfigManager } from './utils/config';
import { DataCollector } from './utils/DataCollector';
import { RconClient } from './rcon/RconClient';
import { BattleMetricsClient } from './battlemetrics/BattleMetricsClient';
import { LogParser } from './utils/LogParser';
import { logger } from './utils/logger';
import * as dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const program = new Command();

program
  .name('punksbusted')
  .description('All-in-one RCON application for Arma Reforger')
  .version('1.0.0');

// Init command - create example config
program
  .command('init')
  .description('Create an example configuration file')
  .option('-o, --output <path>', 'Output path for config file', './config.json')
  .action((options) => {
    try {
      ConfigManager.createExampleConfig(options.output);
      console.log(`Example configuration created at ${options.output}`);
      console.log('Please edit the configuration file with your server details.');
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// Server management commands
const serverCmd = program.command('server').description('Manage server configurations');

serverCmd
  .command('add')
  .description('Add a new server to configuration')
  .requiredOption('-n, --name <name>', 'Server name')
  .requiredOption('-h, --host <host>', 'Server host/IP')
  .requiredOption('-p, --port <port>', 'RCON port', parseInt)
  .requiredOption('-P, --password <password>', 'RCON password')
  .option('-b, --battlemetrics-id <id>', 'BattleMetrics server ID')
  .action((options) => {
    try {
      const config = new ConfigManager();
      config.addServer({
        name: options.name,
        host: options.host,
        port: options.port,
        password: options.password,
        battlemetricsId: options.battlemetricsId
      });
      console.log(`Server '${options.name}' added successfully`);
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

serverCmd
  .command('list')
  .description('List all configured servers')
  .action(() => {
    try {
      const config = new ConfigManager();
      const servers = config.getServers();
      
      if (servers.length === 0) {
        console.log('No servers configured. Use "punksbusted server add" to add a server.');
        return;
      }

      console.log('\nConfigured Servers:');
      servers.forEach((server, index) => {
        console.log(`\n${index + 1}. ${server.name}`);
        console.log(`   Host: ${server.host}:${server.port}`);
        if (server.battlemetricsId) {
          console.log(`   BattleMetrics ID: ${server.battlemetricsId}`);
        }
      });
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

serverCmd
  .command('remove')
  .description('Remove a server from configuration')
  .requiredOption('-n, --name <name>', 'Server name')
  .action((options) => {
    try {
      const config = new ConfigManager();
      config.removeServer(options.name);
      console.log(`Server '${options.name}' removed successfully`);
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// Players command - get player information
program
  .command('players')
  .description('Get current players from server(s)')
  .option('-s, --server <name>', 'Specific server name')
  .option('-a, --all', 'Get players from all servers')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const collector = new DataCollector(configManager);

      let results;
      if (options.server) {
        const serverConfig = configManager.getServer(options.server);
        if (!serverConfig) {
          console.error(`Server '${options.server}' not found`);
          process.exit(1);
        }
        results = [await collector.collectFromServer(serverConfig)];
      } else if (options.all) {
        results = await collector.collectFromAllServers();
      } else {
        console.error('Please specify --server <name> or --all');
        process.exit(1);
      }

      // Display results
      for (const data of results) {
        console.log(`\n=== ${data.serverName} ===`);
        console.log(`Players online: ${data.players.length}`);
        console.log('\nPlayer List:');
        data.players.forEach((player, index) => {
          console.log(`${index + 1}. ${player.name}`);
          console.log(`   IP: ${player.ip}`);
          console.log(`   GUID: ${player.guid}`);
          console.log(`   BE GUID: ${player.beGuid}`);
          console.log(`   Ping: ${player.ping}ms`);
        });
      }
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// Collect command - gather and export data
program
  .command('collect')
  .description('Collect player data from server(s) and export')
  .option('-s, --server <name>', 'Specific server name')
  .option('-a, --all', 'Collect from all servers')
  .option('-f, --format <format>', 'Export format (json, csv, both)', 'json')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const collector = new DataCollector(configManager);

      let results;
      if (options.server) {
        const serverConfig = configManager.getServer(options.server);
        if (!serverConfig) {
          console.error(`Server '${options.server}' not found`);
          process.exit(1);
        }
        results = [await collector.collectFromServer(serverConfig)];
      } else if (options.all) {
        results = await collector.collectFromAllServers();
      } else {
        console.error('Please specify --server <name> or --all');
        process.exit(1);
      }

      // Export data
      await collector.exportData(results, options.format as any);
      
      // Display summary
      console.log('\n=== Collection Summary ===');
      console.log(`Total servers: ${results.length}`);
      console.log(`Total players: ${results.reduce((sum, r) => sum + r.players.length, 0)}`);
      console.log(`Unique IPs: ${collector.getUniqueIPs(results).length}`);
      console.log(`Unique GUIDs: ${collector.getUniqueGUIDs(results).length}`);
      console.log(`Unique BE GUIDs: ${collector.getUniqueBEGUIDs(results).length}`);
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// RCON command - send raw RCON commands
program
  .command('rcon')
  .description('Send raw RCON command to server')
  .requiredOption('-s, --server <name>', 'Server name')
  .requiredOption('-c, --command <command>', 'RCON command to execute')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const serverConfig = configManager.getServer(options.server);
      
      if (!serverConfig) {
        console.error(`Server '${options.server}' not found`);
        process.exit(1);
      }

      const rconClient = new RconClient({
        host: serverConfig.host,
        port: serverConfig.port,
        password: serverConfig.password
      });

      await rconClient.connect();
      const response = await rconClient.sendCommand(options.command);
      console.log('\nServer Response:');
      console.log(response);
      rconClient.disconnect();
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// BattleMetrics commands
const bmCmd = program.command('battlemetrics').alias('bm').description('BattleMetrics integration');

bmCmd
  .command('configure')
  .description('Configure BattleMetrics API access')
  .requiredOption('-t, --token <token>', 'BattleMetrics API token')
  .option('-o, --org <organizationId>', 'Organization ID')
  .action((options) => {
    try {
      const config = new ConfigManager();
      config.setBattleMetricsConfig(options.token, options.org);
      console.log('BattleMetrics configuration saved successfully');
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

bmCmd
  .command('search-player')
  .description('Search for a player on BattleMetrics')
  .requiredOption('-q, --query <query>', 'Search query (player name or identifier)')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const collector = new DataCollector(configManager);
      
      const players = await collector.searchPlayer(options.query);
      
      if (players.length === 0) {
        console.log('No players found');
        return;
      }

      console.log(`\nFound ${players.length} player(s):`);
      players.forEach((player: any, index: number) => {
        console.log(`\n${index + 1}. ${player.name} (ID: ${player.id})`);
        console.log(`   Last Seen: ${player.lastSeen}`);
        if (player.identifiers.length > 0) {
          console.log('   Identifiers:');
          player.identifiers.forEach((id: any) => {
            console.log(`     - ${id.type}: ${id.identifier}`);
          });
        }
      });
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

bmCmd
  .command('server-info')
  .description('Get server information from BattleMetrics')
  .requiredOption('-i, --id <serverId>', 'BattleMetrics server ID')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const config = configManager.getConfig();
      
      if (!config.battlemetrics?.apiToken) {
        console.error('BattleMetrics not configured. Use "punksbusted bm configure" first.');
        process.exit(1);
      }

      const client = new BattleMetricsClient({
        apiToken: config.battlemetrics.apiToken
      });

      const server = await client.getServer(options.id);
      console.log('\n=== Server Information ===');
      console.log(`Name: ${server.name}`);
      console.log(`IP: ${server.ip}:${server.port}`);
      console.log(`Players: ${server.players}/${server.maxPlayers}`);
      console.log(`Status: ${server.status}`);
      console.log(`Country: ${server.country}`);
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// Admin commands
const adminCmd = program.command('admin').description('Administrative actions');

adminCmd
  .command('kick')
  .description('Kick a player from the server')
  .requiredOption('-s, --server <name>', 'Server name')
  .requiredOption('-p, --player <id>', 'Player ID or name')
  .option('-r, --reason <reason>', 'Kick reason')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const serverConfig = configManager.getServer(options.server);
      
      if (!serverConfig) {
        console.error(`Server '${options.server}' not found`);
        process.exit(1);
      }

      const rconClient = new RconClient({
        host: serverConfig.host,
        port: serverConfig.port,
        password: serverConfig.password
      });

      await rconClient.connect();
      const response = await rconClient.kickPlayer(options.player, options.reason);
      console.log('Player kicked successfully');
      console.log(response);
      rconClient.disconnect();
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

adminCmd
  .command('ban')
  .description('Ban a player from the server')
  .requiredOption('-s, --server <name>', 'Server name')
  .requiredOption('-p, --player <id>', 'Player ID or GUID')
  .option('-d, --duration <minutes>', 'Ban duration in minutes (0 = permanent)', '0')
  .option('-r, --reason <reason>', 'Ban reason')
  .action(async (options) => {
    try {
      const configManager = new ConfigManager();
      const serverConfig = configManager.getServer(options.server);
      
      if (!serverConfig) {
        console.error(`Server '${options.server}' not found`);
        process.exit(1);
      }

      const rconClient = new RconClient({
        host: serverConfig.host,
        port: serverConfig.port,
        password: serverConfig.password
      });

      await rconClient.connect();
      const response = await rconClient.banPlayer(
        options.player,
        parseInt(options.duration),
        options.reason
      );
      console.log('Player banned successfully');
      console.log(response);
      rconClient.disconnect();
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

// Log parsing commands
const logsCmd = program.command('logs').description('Parse server mod logs');

logsCmd
  .command('parse')
  .description('Parse PunksBusted events from server log file')
  .requiredOption('-f, --file <path>', 'Path to server log file')
  .option('-t, --type <type>', 'Filter by event type (connect, disconnect, kill, damage)')
  .option('-g, --guid <guid>', 'Filter by player GUID')
  .option('-e, --export <format>', 'Export format (json or csv)')
  .option('-o, --output <path>', 'Output file path')
  .action(async (options) => {
    try {
      const parser = new LogParser();
      let events = await parser.parseLogFile(options.file);

      // Apply filters
      if (options.type) {
        events = parser.filterEventsByType(events, options.type);
      }

      if (options.guid) {
        events = parser.filterEventsByGUID(events, options.guid);
      }

      // Export or display
      if (options.export && options.output) {
        if (options.export === 'json') {
          parser.exportToJSON(events, options.output);
        } else if (options.export === 'csv') {
          parser.exportToCSV(events, options.output);
        }
      } else {
        // Display events
        console.log(`\nParsed ${events.length} events:\n`);
        events.forEach((event, index) => {
          console.log(`${index + 1}. [${event.timestamp.toISOString()}] ${event.type.toUpperCase()}`);
          console.log(`   ${JSON.stringify(event.data, null, 2)}`);
        });
      }
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

logsCmd
  .command('watch')
  .description('Watch server log file for new events in real-time')
  .requiredOption('-f, --file <path>', 'Path to server log file')
  .option('-t, --type <type>', 'Filter by event type')
  .action((options) => {
    try {
      const parser = new LogParser();
      
      console.log(`Watching log file: ${options.file}`);
      console.log('Press Ctrl+C to stop\n');

      const watcher = parser.watchLogFile(options.file, (event) => {
        if (!options.type || event.type === options.type) {
          console.log(`[${event.timestamp.toISOString()}] ${event.type.toUpperCase()}`);
          console.log(JSON.stringify(event.data, null, 2));
          console.log('---');
        }
      });

      if (!watcher) {
        console.error('Failed to watch file');
        process.exit(1);
      }

      // Keep process alive
      process.on('SIGINT', () => {
        watcher.close();
        console.log('\nStopped watching');
        process.exit(0);
      });
    } catch (error: any) {
      logger.error(error.message);
      process.exit(1);
    }
  });

program.parse();
