# PunksBusted

All-in-one RCON application for Arma Reforger with BattleMetrics integration. Gather player IPs, GUIDs, and BE GUIDs from your game servers.

## Features

- **RCON Client**: Full BattlEye RCON protocol implementation for Arma Reforger
- **Player Data Collection**: Automatically collect IPs, GUIDs, and BattlEye GUIDs from connected players
- **BattleMetrics Integration**: Pull server data, player information, and ban lists from BattleMetrics
- **Data Export**: Export collected data in JSON or CSV formats
- **Server Management**: Manage multiple server configurations
- **Admin Tools**: Kick and ban players directly from the command line
- **Extensible**: Use as a CLI tool or integrate into your own Node.js applications

## Installation

### Prerequisites

- Node.js 18.x or higher
- npm or yarn
- RCON access to your Arma Reforger server
- (Optional) BattleMetrics API token for extended features

### Install from source

```bash
git clone https://github.com/Skeeter-Modding/PunksBusted.git
cd PunksBusted
npm install
npm run build
```

### Make CLI globally available

```bash
npm link
```

## Quick Start

### 1. Initialize Configuration

Create an example configuration file:

```bash
punksbusted init
```

This creates a `config.json` file. Edit it with your server details:

```json
{
  "battlemetrics": {
    "apiToken": "your_battlemetrics_api_token_here",
    "organizationId": "your_organization_id_here"
  },
  "servers": [
    {
      "name": "My Arma Server",
      "host": "127.0.0.1",
      "port": 2302,
      "password": "your_rcon_password",
      "battlemetricsId": "server_id_here"
    }
  ],
  "dataExport": {
    "enabled": true,
    "format": "both",
    "directory": "./data"
  }
}
```

### 2. Add a Server

```bash
punksbusted server add \
  --name "My Server" \
  --host 192.168.1.100 \
  --port 2302 \
  --password myRconPassword \
  --battlemetrics-id 12345678
```

### 3. Get Player Information

View current players on a server:

```bash
punksbusted players --server "My Server"
```

Or get players from all servers:

```bash
punksbusted players --all
```

### 4. Collect and Export Data

Collect player data and export to JSON:

```bash
punksbusted collect --all --format json
```

Export to CSV:

```bash
punksbusted collect --all --format csv
```

Export to both formats:

```bash
punksbusted collect --all --format both
```

## CLI Commands

### Server Management

```bash
# List all configured servers
punksbusted server list

# Add a new server
punksbusted server add -n "Server Name" -h host -p port -P password

# Remove a server
punksbusted server remove -n "Server Name"
```

### Player Data

```bash
# Get current players from a specific server
punksbusted players --server "Server Name"

# Get players from all servers
punksbusted players --all

# Collect and export data
punksbusted collect --all --format both
```

### RCON Commands

```bash
# Send raw RCON command
punksbusted rcon --server "Server Name" --command "players"

# Example: Get server info
punksbusted rcon --server "Server Name" --command "serverinfo"
```

### BattleMetrics Integration

```bash
# Configure BattleMetrics API
punksbusted bm configure --token YOUR_API_TOKEN --org YOUR_ORG_ID

# Search for a player
punksbusted bm search-player --query "PlayerName"

# Get server information
punksbusted bm server-info --id 12345678
```

### Admin Actions

```bash
# Kick a player
punksbusted admin kick --server "Server Name" --player "PlayerName" --reason "Reason"

# Ban a player (permanent)
punksbusted admin ban --server "Server Name" --player "PlayerGUID" --reason "Reason"

# Ban a player (temporary - 60 minutes)
punksbusted admin ban --server "Server Name" --player "PlayerGUID" --duration 60 --reason "Reason"
```

## Programmatic Usage

You can also use PunksBusted as a library in your Node.js applications:

```typescript
import { RconClient, BattleMetricsClient, ConfigManager, DataCollector } from 'punksbusted';

// Connect to RCON
const rcon = new RconClient({
  host: '127.0.0.1',
  port: 2302,
  password: 'password'
});

await rcon.connect();
const players = await rcon.getPlayers();
console.log('Players:', players);

// Get IPs, GUIDs, BE GUIDs
const ips = await rcon.getIPs();
const guids = await rcon.getGUIDs();
const beGuids = await rcon.getBEGUIDs();

rcon.disconnect();

// Use BattleMetrics
const bm = new BattleMetricsClient({
  apiToken: 'your_token'
});

const server = await bm.getServer('server_id');
const bmPlayers = await bm.getServerPlayers('server_id');
```

## Server-Side Mod Support

For enhanced data collection, you can install a companion mod on your Arma Reforger server. The mod can push additional data to the application via custom RCON commands or log files.

### Creating a Server Mod

Create a new mod in your Arma Reforger Workshop Tools:

1. Create a new addon
2. Add a script that logs player join/leave events with GUIDs
3. Use the `PrintFormat` function to output data that can be parsed

Example EnforceScript code:

```c
modded class SCR_PlayerController
{
    override void OnPlayerConnected()
    {
        super.OnPlayerConnected();
        
        string playerUID = GetGame().GetPlayerManager().GetPlayerIdentity(GetPlayerId());
        string playerName = GetGame().GetPlayerManager().GetPlayerName(GetPlayerId());
        
        // Log format: PUNKSBUSTED|CONNECT|GUID|NAME
        PrintFormat("PUNKSBUSTED|CONNECT|%1|%2", playerUID, playerName);
    }
    
    override void OnPlayerDisconnected()
    {
        super.OnPlayerDisconnected();
        
        string playerUID = GetGame().GetPlayerManager().GetPlayerIdentity(GetPlayerId());
        
        // Log format: PUNKSBUSTED|DISCONNECT|GUID
        PrintFormat("PUNKSBUSTED|DISCONNECT|%1", playerUID);
    }
}
```

The application can then parse server logs to extract this additional information.

## Configuration

### Environment Variables

You can also use environment variables for configuration:

```bash
export LOG_LEVEL=debug
export BATTLEMETRICS_TOKEN=your_token
```

### Config File Structure

```json
{
  "battlemetrics": {
    "apiToken": "string",
    "organizationId": "string"
  },
  "servers": [
    {
      "name": "string",
      "host": "string",
      "port": number,
      "password": "string",
      "battlemetricsId": "string"
    }
  ],
  "dataExport": {
    "enabled": boolean,
    "format": "json" | "csv" | "both",
    "directory": "string"
  }
}
```

## Data Export Format

### JSON Format

```json
[
  {
    "timestamp": "2024-01-01T12:00:00.000Z",
    "serverName": "My Server",
    "players": [
      {
        "id": "0",
        "name": "Player Name",
        "ip": "192.168.1.100",
        "guid": "1234567890abcdef",
        "beGuid": "1234567890abcdef",
        "ping": 45,
        "uptime": 0
      }
    ],
    "battlemetricsData": {
      "server": { ... },
      "players": [ ... ],
      "activity": [ ... ]
    }
  }
]
```

### CSV Format

```csv
Timestamp,Server,Player ID,Player Name,IP,GUID,BE GUID,Ping
2024-01-01T12:00:00.000Z,My Server,0,"Player Name",192.168.1.100,1234567890abcdef,1234567890abcdef,45
```

## BattleMetrics API

To use BattleMetrics features, you need an API token:

1. Log in to [BattleMetrics](https://www.battlemetrics.com/)
2. Go to Settings → API Access
3. Create a new API token with appropriate permissions
4. Configure the token using `punksbusted bm configure --token YOUR_TOKEN`

### Required Permissions

- `server:read` - Read server information
- `player:read` - Read player information
- `ban:read` - Read ban lists
- `ban:write` - Create bans (optional)

## Troubleshooting

### Connection Issues

- Verify RCON is enabled on your server
- Check firewall rules allow UDP traffic on the RCON port
- Ensure the RCON password is correct

### BattleMetrics Issues

- Verify your API token is valid and has required permissions
- Check if the server ID is correct
- Ensure your organization ID is set (for ban management)

### Data Collection

- Make sure the server is online and responsive
- Check network connectivity to the server
- Review logs in `error.log` and `combined.log`

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

This project is licensed under the ISC License - see the LICENSE file for details.

## Support

For issues and questions:
- Open an issue on GitHub
- Check the documentation
- Review the example configuration

## Acknowledgments

- Built for the Arma Reforger community
- BattleMetrics API integration
- BattlEye RCON protocol implementation
