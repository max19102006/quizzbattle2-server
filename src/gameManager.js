const { getAnswer, validateAnswer } = require("./geminiService");

// Génère l'arbre du tournoi selon les équipes participantes
function generateTournament(teams) {
  const activeTeams = Object.entries(teams)
    .filter(([_, team]) => team.players.length > 0)
    .map(([color, team]) => ({ color, name: team.name }));

  if (activeTeams.length < 2) return { error: "Minimum 2 équipes requises" };

  // Mélanger les équipes
  for (let i = activeTeams.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [activeTeams[i], activeTeams[j]] = [activeTeams[j], activeTeams[i]];
  }

  const matches = [];

  if (activeTeams.length === 2) {
    matches.push({
      id: "finale",
      type: "finale",
      team1: activeTeams[0],
      team2: activeTeams[1],
      winner: null,
    });
  } else if (activeTeams.length === 3) {
    matches.push({
      id: "semi1",
      type: "demi-finale",
      team1: activeTeams[0],
      team2: activeTeams[1],
      winner: null,
    });
    matches.push({
      id: "finale",
      type: "finale",
      team1: activeTeams[2],
      team2: null, // Sera rempli après la demi-finale
      winner: null,
    });
  } else if (activeTeams.length === 4) {
    matches.push({
      id: "semi1",
      type: "demi-finale",
      team1: activeTeams[0],
      team2: activeTeams[1],
      winner: null,
    });
    matches.push({
      id: "semi2",
      type: "demi-finale",
      team1: activeTeams[2],
      team2: activeTeams[3],
      winner: null,
    });
    matches.push({
      id: "finale",
      type: "finale",
      team1: null,
      team2: null,
      winner: null,
    });
  }

  return { matches, currentMatchIndex: 0 };
}

// Démarre un match entre deux équipes
function startMatch(room, team1Color, team2Color) {
  room.currentMatch = {
    team1: team1Color,
    team2: team2Color,
    scores: { [team1Color]: 0, [team2Color]: 0 },
    lives: { [team1Color]: 2, [team2Color]: 2 },
    wins: { [team1Color]: 0, [team2Color]: 0 },
    currentManche: 1,
    phase: "idle", // idle | discussion | enchere
    currentQuestion: null,
    correctAnswer: null,
    timer: null,
  };
  return room.currentMatch;
}

// Phase Discussion — l'IA génère la réponse
async function startDiscussion(room, question) {
  const match = room.currentMatch;
  if (!match) return { error: "Pas de match en cours" };

  const correctAnswer = await getAnswer(question);
  if (!correctAnswer) return { error: "Impossible d'obtenir une réponse" };

  match.phase = "discussion";
  match.currentQuestion = question;
  match.correctAnswer = correctAnswer;
  match.answers = {};
  match.attempts = {};

  return {
    success: true,
    question,
    correctAnswer,
    duration: 10, // 10 secondes
  };
}

// Phase Enchère — mise des points
async function startEnchere(room, question) {
  const match = room.currentMatch;
  if (!match) return { error: "Pas de match en cours" };

  const correctAnswer = await getAnswer(question);
  if (!correctAnswer) return { error: "Impossible d'obtenir une réponse" };

  match.phase = "enchere";
  match.currentQuestion = question;
  match.correctAnswer = correctAnswer;
  match.bids = {};
  match.enchereAnswers = {};

  return {
    success: true,
    question,
    correctAnswer,
    bidDuration: 5,    // 5 secondes pour miser
    answerDuration: 30, // 30 secondes pour répondre
  };
}

// Valider la réponse d'un joueur (discussion)
async function validatePlayerAnswer(room, playerId, playerAnswer) {
  const match = room.currentMatch;
  if (!match) return { error: "Pas de match en cours" };

  const isCorrect = await validateAnswer(
    match.currentQuestion,
    match.correctAnswer,
    playerAnswer
  );

  // Trouver l'équipe du joueur
  const player = room.players.find((p) => p.id === playerId);
  if (!player) return { error: "Joueur introuvable" };

  const teamColor = player.team;

  if (isCorrect) {
    match.scores[teamColor] += 1;
    return { correct: true, teamColor, scores: match.scores };
  } else {
    // Gérer les tentatives (max 2)
    if (!match.attempts[teamColor]) match.attempts[teamColor] = 0;
    match.attempts[teamColor]++;

    if (match.attempts[teamColor] >= 2) {
      // Perdre une vie
      match.lives[teamColor]--;
      return {
        correct: false,
        livesLost: true,
        lives: match.lives,
        scores: match.scores,
      };
    }

    return {
      correct: false,
      livesLost: false,
      attemptsLeft: 2 - match.attempts[teamColor],
    };
  }
}

// Vérifier si une équipe a gagné la manche
function checkMancheWinner(room) {
  const match = room.currentMatch;
  if (!match) return null;

  for (const [teamColor, lives] of Object.entries(match.lives)) {
    if (lives <= 0) {
      // L'autre équipe gagne la manche
      const winner = Object.keys(match.lives).find((t) => t !== teamColor);
      match.wins[winner]++;

      // Vérifier si 2 manches gagnées
      if (match.wins[winner] >= 2) {
        return { matchWinner: winner, mancheWinner: winner };
      }

      // Réinitialiser pour la prochaine manche
      match.currentManche++;
      match.lives = {
        [match.team1]: 2,
        [match.team2]: 2,
      };
      match.phase = "idle";

      return { mancheWinner: winner, matchWinner: null };
    }
  }
  return null;
}

module.exports = {
  generateTournament,
  startMatch,
  startDiscussion,
  startEnchere,
  validatePlayerAnswer,
  checkMancheWinner,
};