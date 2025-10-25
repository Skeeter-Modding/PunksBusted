import * as fs from 'fs';
import * as readline from 'readline';
import { logger } from './logger';

export interface LogEvent {
  timestamp: Date;
  type: string;
  data: any;
}

/**
 * Parser for PunksBusted server mod log entries
 */
export class LogParser {
  /**
   * Parse PunksBusted log entries from server log file
   */
  async parseLogFile(filePath: string): Promise<LogEvent[]> {
    const events: LogEvent[] = [];
    
    if (!fs.existsSync(filePath)) {
      logger.warn(`Log file not found: ${filePath}`);
      return events;
    }

    const fileStream = fs.createReadStream(filePath);
    const rl = readline.createInterface({
      input: fileStream,
      crlfDelay: Infinity
    });

    for await (const line of rl) {
      const event = this.parseLine(line);
      if (event) {
        events.push(event);
      }
    }

    logger.info(`Parsed ${events.length} events from ${filePath}`);
    return events;
  }

  /**
   * Parse a single log line
   */
  private parseLine(line: string): LogEvent | null {
    // Look for PUNKSBUSTED prefix
    const match = line.match(/PUNKSBUSTED\|(.*)/);
    if (!match) return null;

    const parts = match[1].split('|');
    const type = parts[0];

    // Extract timestamp from log line if available
    // Format: [YYYY-MM-DD HH:MM:SS] or similar
    const timestampMatch = line.match(/\[(\d{4}-\d{2}-\d{2}\s+\d{2}:\d{2}:\d{2})\]/);
    const timestamp = timestampMatch ? new Date(timestampMatch[1]) : new Date();

    switch (type) {
      case 'CONNECT':
        return {
          timestamp,
          type: 'connect',
          data: {
            playerId: parts[1],
            guid: parts[2],
            name: parts[3],
            ip: parts[4]
          }
        };

      case 'DISCONNECT':
        return {
          timestamp,
          type: 'disconnect',
          data: {
            playerId: parts[1],
            guid: parts[2]
          }
        };

      case 'KILL':
        return {
          timestamp,
          type: 'kill',
          data: {
            killerGuid: parts[1],
            victimGuid: parts[2],
            weapon: parts[3]
          }
        };

      case 'DAMAGE':
        return {
          timestamp,
          type: 'damage',
          data: {
            attackerGuid: parts[1],
            victimGuid: parts[2],
            damage: parseFloat(parts[3])
          }
        };

      case 'PLAYER_INFO':
        return {
          timestamp,
          type: 'player_info',
          data: {
            playerId: parts[1],
            guid: parts[2],
            name: parts[3],
            position: {
              x: parseFloat(parts[4]),
              y: parseFloat(parts[5]),
              z: parseFloat(parts[6])
            }
          }
        };

      default:
        logger.debug(`Unknown log event type: ${type}`);
        return null;
    }
  }

  /**
   * Watch log file for new entries in real-time
   */
  watchLogFile(filePath: string, callback: (event: LogEvent) => void): fs.FSWatcher | null {
    if (!fs.existsSync(filePath)) {
      logger.error(`Cannot watch non-existent file: ${filePath}`);
      return null;
    }

    let fileSize = fs.statSync(filePath).size;
    
    const watcher = fs.watch(filePath, async (eventType) => {
      if (eventType === 'change') {
        const stats = fs.statSync(filePath);
        
        // Only read new content
        if (stats.size > fileSize) {
          const stream = fs.createReadStream(filePath, {
            start: fileSize,
            end: stats.size
          });

          const rl = readline.createInterface({
            input: stream,
            crlfDelay: Infinity
          });

          for await (const line of rl) {
            const event = this.parseLine(line);
            if (event) {
              callback(event);
            }
          }

          fileSize = stats.size;
        }
      }
    });

    logger.info(`Watching log file: ${filePath}`);
    return watcher;
  }

  /**
   * Filter events by type
   */
  filterEventsByType(events: LogEvent[], type: string): LogEvent[] {
    return events.filter(e => e.type === type);
  }

  /**
   * Get events within a time range
   */
  filterEventsByTimeRange(events: LogEvent[], startTime: Date, endTime: Date): LogEvent[] {
    return events.filter(e => e.timestamp >= startTime && e.timestamp <= endTime);
  }

  /**
   * Get events for a specific player GUID
   */
  filterEventsByGUID(events: LogEvent[], guid: string): LogEvent[] {
    return events.filter(e => {
      const data = e.data;
      return data.guid === guid || 
             data.killerGuid === guid || 
             data.victimGuid === guid ||
             data.attackerGuid === guid;
    });
  }

  /**
   * Export events to JSON
   */
  exportToJSON(events: LogEvent[], filePath: string): void {
    fs.writeFileSync(filePath, JSON.stringify(events, null, 2), 'utf8');
    logger.info(`Exported ${events.length} events to ${filePath}`);
  }

  /**
   * Export events to CSV
   */
  exportToCSV(events: LogEvent[], filePath: string): void {
    const headers = ['Timestamp', 'Type', 'Data'];
    const rows = [headers.join(',')];

    for (const event of events) {
      rows.push([
        event.timestamp.toISOString(),
        event.type,
        `"${JSON.stringify(event.data).replace(/"/g, '""')}"`
      ].join(','));
    }

    fs.writeFileSync(filePath, rows.join('\n'), 'utf8');
    logger.info(`Exported ${events.length} events to ${filePath}`);
  }
}
