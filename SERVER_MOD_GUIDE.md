# Server Mod Integration Guide

This guide explains how to create a companion mod for your Arma Reforger server to enhance data collection with PunksBusted.

## Overview

The server-side mod can:
- Log detailed player connection events with GUIDs
- Track player actions and events
- Export additional metadata not available through RCON
- Provide real-time event streaming

## Creating the Mod

### 1. Setup Arma Reforger Tools

1. Open Arma Reforger Workshop Tools
2. Create a new addon/mod
3. Name it something like "PunksBusted_ServerHelper"

### 2. Create the Script Files

#### Main Mod Script (Scripts/Game/PunksBusted/PunksBusted_Helper.c)

```c
// PunksBusted Server Helper
// Logs player events for external data collection

class PunksBusted_Helper
{
    // Log format delimiter
    private const string LOG_PREFIX = "PUNKSBUSTED";
    
    // Log player connection
    static void LogPlayerConnect(int playerId, string guid, string name, string ip)
    {
        PrintFormat("%1|CONNECT|%2|%3|%4|%5", 
            LOG_PREFIX, 
            playerId, 
            guid, 
            name, 
            ip
        );
    }
    
    // Log player disconnection
    static void LogPlayerDisconnect(int playerId, string guid)
    {
        PrintFormat("%1|DISCONNECT|%2|%3", 
            LOG_PREFIX, 
            playerId, 
            guid
        );
    }
    
    // Log player kill
    static void LogPlayerKill(string killerGuid, string victimGuid, string weapon)
    {
        PrintFormat("%1|KILL|%2|%3|%4", 
            LOG_PREFIX, 
            killerGuid, 
            victimGuid, 
            weapon
        );
    }
    
    // Log player damage
    static void LogPlayerDamage(string attackerGuid, string victimGuid, float damage)
    {
        PrintFormat("%1|DAMAGE|%2|%3|%4", 
            LOG_PREFIX, 
            attackerGuid, 
            victimGuid, 
            damage
        );
    }
    
    // Export current player list (can be triggered via RCON)
    static void ExportPlayerList()
    {
        PlayerManager playerManager = GetGame().GetPlayerManager();
        int playerCount = playerManager.GetPlayerCount();
        
        PrintFormat("%1|PLAYER_LIST_START|%2", LOG_PREFIX, playerCount);
        
        for (int i = 0; i < playerCount; i++)
        {
            int playerId = playerManager.GetPlayerIdFromIndex(i);
            string guid = playerManager.GetPlayerIdentity(playerId);
            string name = playerManager.GetPlayerName(playerId);
            
            // Get additional info if available
            IEntity playerEntity = playerManager.GetPlayerControlledEntity(playerId);
            vector position = playerEntity.GetOrigin();
            
            PrintFormat("%1|PLAYER_INFO|%2|%3|%4|%5|%6|%7", 
                LOG_PREFIX,
                playerId,
                guid,
                name,
                position[0],
                position[1],
                position[2]
            );
        }
        
        PrintFormat("%1|PLAYER_LIST_END", LOG_PREFIX);
    }
}
```

#### Player Controller Modification (Scripts/Game/PunksBusted/SCR_PlayerController_PunksBusted.c)

```c
modded class SCR_PlayerController
{
    override void OnPlayerConnected()
    {
        super.OnPlayerConnected();
        
        int playerId = GetPlayerId();
        string guid = GetGame().GetPlayerManager().GetPlayerIdentity(playerId);
        string name = GetGame().GetPlayerManager().GetPlayerName(playerId);
        
        // Try to get IP (may not be available depending on server settings)
        string ip = "0.0.0.0";
        
        PunksBusted_Helper.LogPlayerConnect(playerId, guid, name, ip);
    }
    
    override void OnPlayerDisconnected(int playerId, KickCauseCode cause, int timeout)
    {
        string guid = GetGame().GetPlayerManager().GetPlayerIdentity(playerId);
        PunksBusted_Helper.LogPlayerDisconnect(playerId, guid);
        
        super.OnPlayerDisconnected(playerId, cause, timeout);
    }
}
```

#### Damage Handler (Scripts/Game/PunksBusted/SCR_DamageHandler_PunksBusted.c)

```c
modded class SCR_CharacterDamageManagerComponent
{
    override void OnDamage(
        EDamageType dType, 
        float damage, 
        HitZone pHitZone, 
        notnull Instigator instigator, 
        inout vector hitTransform[3], 
        float speed, 
        int colliderID, 
        int nodeID)
    {
        super.OnDamage(dType, damage, pHitZone, instigator, hitTransform, speed, colliderID, nodeID);
        
        // Get victim info
        IEntity victimEntity = GetOwner();
        int victimPlayerId = GetGame().GetPlayerManager().GetPlayerIdFromControlledEntity(victimEntity);
        
        if (victimPlayerId > 0)
        {
            string victimGuid = GetGame().GetPlayerManager().GetPlayerIdentity(victimPlayerId);
            
            // Get attacker info
            IEntity attackerEntity = instigator.GetInstigatorEntity();
            if (attackerEntity)
            {
                int attackerPlayerId = GetGame().GetPlayerManager().GetPlayerIdFromControlledEntity(attackerEntity);
                if (attackerPlayerId > 0)
                {
                    string attackerGuid = GetGame().GetPlayerManager().GetPlayerIdentity(attackerPlayerId);
                    PunksBusted_Helper.LogPlayerDamage(attackerGuid, victimGuid, damage);
                }
            }
        }
    }
    
    override void HandleDeath(EDamageType dType, Instigator instigator)
    {
        super.HandleDeath(dType, instigator);
        
        // Get victim info
        IEntity victimEntity = GetOwner();
        int victimPlayerId = GetGame().GetPlayerManager().GetPlayerIdFromControlledEntity(victimEntity);
        
        if (victimPlayerId > 0)
        {
            string victimGuid = GetGame().GetPlayerManager().GetPlayerIdentity(victimPlayerId);
            
            // Get killer info
            IEntity killerEntity = instigator.GetInstigatorEntity();
            string weapon = "unknown";
            
            if (killerEntity)
            {
                int killerPlayerId = GetGame().GetPlayerManager().GetPlayerIdFromControlledEntity(killerEntity);
                if (killerPlayerId > 0)
                {
                    string killerGuid = GetGame().GetPlayerManager().GetPlayerIdentity(killerPlayerId);
                    
                    // Try to get weapon name
                    BaseWeaponComponent weaponComp = instigator.GetWeaponComponent();
                    if (weaponComp)
                    {
                        weapon = weaponComp.GetOwner().GetName();
                    }
                    
                    PunksBusted_Helper.LogPlayerKill(killerGuid, victimGuid, weapon);
                }
            }
        }
    }
}
```

### 3. Configure the Mod

Create a `config.cpp` file in your mod directory:

```cpp
class CfgPatches
{
    class PunksBusted_ServerHelper
    {
        units[] = {};
        weapons[] = {};
        requiredVersion = 0.1;
        requiredAddons[] = {"ScriptedWorld"};
    };
};

class CfgMods
{
    class PunksBusted_ServerHelper
    {
        type = "mod";
        name = "PunksBusted Server Helper";
        author = "Your Name";
        version = "1.0";
        dependencies[] = {"Game", "World"};
        
        class defs
        {
            class gameScriptModule
            {
                value = "";
                files[] = 
                {
                    "PunksBusted/Scripts/Game"
                };
            };
        };
    };
};
```

## Parsing Log Data

The PunksBusted application can parse these log entries. Here's how to extend the application:

### Add Log Parser (src/utils/LogParser.ts)

```typescript
import * as fs from 'fs';
import * as readline from 'readline';

export interface LogEvent {
  timestamp: Date;
  type: string;
  data: any;
}

export class LogParser {
  /**
   * Parse PunksBusted log entries from server log file
   */
  async parseLogFile(filePath: string): Promise<LogEvent[]> {
    const events: LogEvent[] = [];
    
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

    switch (type) {
      case 'CONNECT':
        return {
          timestamp: new Date(),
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
          timestamp: new Date(),
          type: 'disconnect',
          data: {
            playerId: parts[1],
            guid: parts[2]
          }
        };

      case 'KILL':
        return {
          timestamp: new Date(),
          type: 'kill',
          data: {
            killerGuid: parts[1],
            victimGuid: parts[2],
            weapon: parts[3]
          }
        };

      case 'DAMAGE':
        return {
          timestamp: new Date(),
          type: 'damage',
          data: {
            attackerGuid: parts[1],
            victimGuid: parts[2],
            damage: parseFloat(parts[3])
          }
        };

      default:
        return null;
    }
  }
}
```

## Installation

1. Pack your mod using Arma Reforger Tools
2. Upload to Workshop or install locally
3. Add to your server's mod list
4. Restart the server

## Testing

After installing the mod:

1. Connect to your server
2. Check the server console logs for PUNKSBUSTED entries
3. Look in the server log files (usually in profile directory)
4. Test with the PunksBusted log parser

## Integration with PunksBusted

To integrate the log parser with the main application, you can:

1. Configure a log file watcher
2. Parse new log entries in real-time
3. Combine with RCON data for comprehensive tracking
4. Export enhanced data with event timelines

## Advanced Features

### Real-time Event Streaming

You can extend the mod to write events to a separate file that PunksBusted monitors:

```c
// In PunksBusted_Helper
static void WriteEventToFile(string eventData)
{
    FileHandle file = FileIO.OpenFile("$profile:punksbusted_events.log", FileMode.APPEND);
    if (file)
    {
        file.WriteLine(eventData);
        file.Close();
    }
}
```

### Custom RCON Commands

Add custom commands that PunksBusted can call:

```c
// Add to your mod
class PunksBusted_RconCommands
{
    static void RegisterCommands()
    {
        // Register custom command handler
        GetGame().GetRconManager().RegisterCommand(
            "pb_export", 
            PunksBusted_Helper.ExportPlayerList
        );
    }
}
```

Then call from PunksBusted:

```bash
punksbusted rcon --server "My Server" --command "pb_export"
```

## Troubleshooting

- **Mod not loading**: Check server logs for script errors
- **No log entries**: Verify PrintFormat is enabled on the server
- **Performance issues**: Reduce logging frequency for high-traffic servers

## Support

For mod development help:
- Check Arma Reforger modding documentation
- Visit the Bohemia Interactive forums
- Join the Arma Reforger Discord
