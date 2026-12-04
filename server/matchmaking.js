import crypto from 'node:crypto';
import { CASUAL_CONFIG } from '../src/core/constants.js';
import {
  MAX_QUEUE,
  ProtocolError,
  send,
} from './protocol.js';

const CASUAL_MIN_PLAYERS = 4;
const CASUAL_START_DELAY_MS = 30000;

export class Matchmaking {
  constructor(manager, options = {}) {
    this.manager = manager;
    this.queue = [];
    this.matchDelayMs = Number.isFinite(options.matchDelayMs) && options.matchDelayMs >= 0
      ? options.matchDelayMs
      : CASUAL_START_DELAY_MS;
    this.matchTimer = null;
  }

  isQueued(playerId) {
    return this.queue.some((entry) => entry.playerId === playerId);
  }

  queueIndex(playerId) {
    return this.queue.findIndex((entry) => entry.playerId === playerId);
  }

  searchingPayload(entry) {
    return {
      position: this.queueIndex(entry.playerId) + 1,
      queueSize: this.queue.length,
      config: { ...CASUAL_CONFIG },
    };
  }

  clearMatchTimer() {
    if (this.matchTimer) {
      clearTimeout(this.matchTimer);
      this.matchTimer = null;
    }
  }

  armMatchTimer() {
    if (this.matchTimer) return;
    if (this.queue.length < CASUAL_MIN_PLAYERS || this.queue.length >= CASUAL_CONFIG.maxPlayers) return;
    this.matchTimer = setTimeout(() => {
      this.matchTimer = null;
      this.tryMatch({ force: true });
    }, this.matchDelayMs);
    this.matchTimer.unref?.();
  }

  syncMatchTimer() {
    if (this.queue.length >= CASUAL_MIN_PLAYERS && this.queue.length < CASUAL_CONFIG.maxPlayers) {
      this.armMatchTimer();
    } else {
      this.clearMatchTimer();
    }
  }

  destroy() {
    this.clearMatchTimer();
    this.queue = [];
  }

  quickPlay(session, requestId = undefined, colorPreferences = null) {
    if (session.roomCode) {
      const room = this.manager.rooms.get(session.roomCode);
      if (room && room.players.has(session.playerId)) throw new ProtocolError('ALREADY_IN_ROOM');
      session.roomCode = null;
    }

    const existing = this.queue.find((entry) => entry.playerId === session.playerId);
    if (existing) {
      if (colorPreferences) {
        existing.favoriteColorIndex = colorPreferences.favoriteColorIndex;
        existing.altColorIndex = colorPreferences.altColorIndex;
      }
      send(session.socket, 'server.matchSearching', this.searchingPayload(existing), requestId);
      return;
    }

    if (this.queue.length >= MAX_QUEUE) throw new ProtocolError('QUEUE_FULL');

    const entry = {
      playerId: session.playerId,
      joinedAt: Date.now(),
      favoriteColorIndex: colorPreferences?.favoriteColorIndex,
      altColorIndex: colorPreferences?.altColorIndex,
    };
    this.queue.push(entry);
    send(session.socket, 'server.matchSearching', this.searchingPayload(entry), requestId);
    this.tryMatch();
  }

  cancelQuickPlay(session, requestId = undefined) {
    const index = this.queueIndex(session.playerId);
    if (index < 0) throw new ProtocolError('NOT_IN_QUEUE');
    this.queue.splice(index, 1);
    send(session.socket, 'server.matchCancelled', { queueSize: this.queue.length }, requestId);
    this.tryMatch();
  }

  handleDisconnect(playerId) {
    const index = this.queueIndex(playerId);
    if (index < 0) return;
    this.queue.splice(index, 1);
    this.tryMatch();
  }

  validEntries(entries) {
    const valid = [];
    for (const entry of entries) {
      const session = this.manager.sessions.get(entry.playerId);
      if (!session) continue;
      if (session.roomCode) {
        const room = this.manager.rooms.get(session.roomCode);
        if (room && room.players.has(session.playerId)) continue;
        session.roomCode = null;
      }
      valid.push(entry);
    }
    return valid;
  }

  tryMatch({ force = false } = {}) {
    let canForce = Boolean(force);
    while (this.queue.length > 0) {
      const valid = this.validEntries(this.queue);
      this.queue = valid;
      const queueSize = valid.length;
      let groupSize = 0;
      if (queueSize >= CASUAL_CONFIG.maxPlayers) groupSize = CASUAL_CONFIG.maxPlayers;
      else if (canForce && queueSize >= CASUAL_MIN_PLAYERS) groupSize = queueSize;
      else break;

      const group = valid.slice(0, groupSize);
      this.queue = valid.slice(groupSize);
      canForce = false;
      this.clearMatchTimer();

      let room = null;
      try {
        room = this.manager.createRoomForMatch(group, CASUAL_CONFIG);
      } catch (error) {
        this.queue.unshift(...group);
        this.manager.logError('matchmaking:create', error);
        break;
      }

      if (room.players.size < CASUAL_MIN_PLAYERS) {
        this.manager.deleteRoom(room.code);
        this.queue.unshift(...group);
        break;
      }

      const gameId = crypto.randomUUID();
      try {
        room.startGame(null, { gameId, broadcast: false });
      } catch (error) {
        this.manager.deleteRoom(room.code);
        this.queue.unshift(...group);
        this.manager.logError('matchmaking:start', error);
        break;
      }

      const playerIds = [...room.players.keys()];
      const payload = {
        roomCode: room.code,
        gameId,
        playerIds,
        config: { ...room.config },
      };
      for (const player of room.players.values()) {
        send(player.socket, 'server.matchFound', payload);
      }
      room.emitGameStarted();
    }
    this.syncMatchTimer();
  }
}
