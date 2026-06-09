// Gère les salles de jeu (création, rejoindre, quitter)
const rooms = new Map();

// Générer un code de partie aléatoire ex: "AB12CD"
function generateRoomCode() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// Créer une nouvelle salle
function createRoom(hostId, hostName, mode) {
  let code;
  do {
    code = generateRoomCode();
  } while (rooms.has(code));

  const room = {
    code,
    mode, // "local" ou "online"
    hostId,
    players: [],
    teams: {
      blue: { name: "Bleu", players: [], score: 0, lives: 2, wins: 0 },
      red: { name: "Rouge", players: [], score: 0, lives: 2, wins: 0 },
      yellow: { name: "Jaune", players: [], score: 0, lives: 2, wins: 0 },
      white: { name: "Blanc", players: [], score: 0, lives: 2, wins: 0 },
    },
    status: "waiting", // waiting | playing | finished
    currentMatch: null,
    tournament: null,
  };

  rooms.set(code, room);
  return room;
}

// Rejoindre une salle existante
function joinRoom(code, playerId, playerName) {
  const room = rooms.get(code);
  if (!room) return { error: "Salle introuvable" };
  if (room.status !== "waiting") return { error: "Partie déjà commencée" };
  if (room.players.length >= 16) return { error: "Salle pleine" };

  const player = {
    id: playerId,
    name: playerName,
    team: null,
  };

  room.players.push(player);
  return { success: true, room };
}

// Assigner un joueur à une équipe
function assignTeam(code, playerId, teamColor) {
  const room = rooms.get(code);
  if (!room) return { error: "Salle introuvable" };

  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: "Joueur introuvable" };

  const team = room.teams[teamColor];
  if (!team) return { error: "Équipe invalide" };
  if (team.players.length >= 4) return { error: "Équipe pleine (max 4)" };

  // Retirer le joueur de son ancienne équipe
  if (player.team) {
    const oldTeam = room.teams[player.team];
    oldTeam.players = oldTeam.players.filter((id) => id !== playerId);
  }

  player.team = teamColor;
  team.players.push(playerId);
  return { success: true, room };
}

// Quitter une salle
function leaveRoom(code, playerId) {
  const room = rooms.get(code);
  if (!room) return;

  room.players = room.players.filter((p) => p.id !== playerId);

  // Retirer de l'équipe aussi
  for (const team of Object.values(room.teams)) {
    team.players = team.players.filter((id) => id !== playerId);
  }

  // Supprimer la salle si vide
  if (room.players.length === 0) {
    rooms.delete(code);
  }
}

// Récupérer une salle
function getRoom(code) {
  return rooms.get(code);
}

module.exports = { createRoom, joinRoom, assignTeam, leaveRoom, getRoom };