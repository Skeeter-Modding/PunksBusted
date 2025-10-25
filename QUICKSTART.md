# Quick Start Guide

Get started with PunksBusted in 5 minutes!

## Step 1: Install Dependencies

```bash
npm install
```

## Step 2: Build the Project

```bash
npm run build
```

## Step 3: Create Configuration

```bash
node dist/cli.js init
```

Edit `config.json` with your server details:

```json
{
  "servers": [
    {
      "name": "My Server",
      "host": "your.server.ip",
      "port": 2302,
      "password": "your_rcon_password"
    }
  ]
}
```

## Step 4: Test Connection

```bash
node dist/cli.js players --server "My Server"
```

## Step 5: Collect Data

```bash
node dist/cli.js collect --all --format json
```

Your data will be exported to the `./data` directory!

## Common Use Cases

### Monitor Server in Real-Time

```bash
# Get current players
node dist/cli.js players --all

# Send RCON commands
node dist/cli.js rcon --server "My Server" --command "players"
```

### Export Player Database

```bash
# Export as JSON
node dist/cli.js collect --all --format json

# Export as CSV for Excel
node dist/cli.js collect --all --format csv
```

### BattleMetrics Integration

```bash
# Configure BattleMetrics
node dist/cli.js bm configure --token YOUR_TOKEN

# Search for players
node dist/cli.js bm search-player --query "PlayerName"

# Get server info
node dist/cli.js bm server-info --id YOUR_SERVER_ID
```

### Admin Actions

```bash
# Kick a player
node dist/cli.js admin kick --server "My Server" --player "PlayerID" --reason "AFK"

# Ban a player (1 hour)
node dist/cli.js admin ban --server "My Server" --player "PlayerGUID" --duration 60 --reason "Cheating"
```

### Server Mod Integration

1. Install the PunksBusted server mod (see SERVER_MOD_GUIDE.md)
2. Parse log files:

```bash
# Parse all events
node dist/cli.js logs parse --file /path/to/server.log

# Filter by type
node dist/cli.js logs parse --file /path/to/server.log --type connect

# Watch logs in real-time
node dist/cli.js logs watch --file /path/to/server.log
```

## Tips

- Use `--help` on any command to see available options
- Store sensitive data in `.env` file instead of config.json
- Set up automatic data collection with cron jobs
- Combine RCON and BattleMetrics data for comprehensive tracking

## Need Help?

- Check the main README.md for detailed documentation
- Review SERVER_MOD_GUIDE.md for server integration
- Open an issue on GitHub

## Next Steps

1. Set up BattleMetrics integration for enhanced features
2. Install the server mod for event tracking
3. Set up automated data collection
4. Explore the programmatic API for custom integrations
