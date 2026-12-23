// All user-facing text lives here, so adding another language later
// means translating one file instead of hunting through components.
export const strings = {
  appName: "Chess Coach",
  tagline: "Your personal chess coach",
  home: {
    question: "Have you played chess before?",
    beginner: {
      title: "I'm new to chess",
      description: "Learn the rules and your first ideas, step by step.",
    },
    experienced: {
      title: "I already play",
      description: "Review your games and find out why your mistakes happen.",
    },
  },
  learn: {
    title: "Learn chess",
    placeholder: "The beginner path is coming soon.",
  },
  importGames: {
    title: "Review your games",
    placeholder: "Game import is coming soon.",
  },
  backHome: "Back to start",
  footer: "Open source under GPL-3.0",
} as const;
