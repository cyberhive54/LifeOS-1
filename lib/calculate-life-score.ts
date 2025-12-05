// Life Score Calculation Logic
// Computes life_score, physical_score, digital_score, and health_score for a given day

type LifeDay = {
  date: string
  sleep_hours: number | null
  sleep_on_time: boolean | null
  wake_on_time: boolean | null
  brush_morning_done: boolean | null
  brush_morning_on_time: boolean | null
  brush_night_done: boolean | null
  brush_night_on_time: boolean | null
  no_fap_success: boolean | null
  study_minutes: number | null
}

type TimeBlock = {
  type: string
  on_time: boolean | null
  duration_minutes: number | null
}

type HealthEpisode = {
  start_date: string
  end_date: string | null
  severity: number
}

type JournalEntry = {
  rating: number
}

type DigitalUsage = {
  raw_screen_minutes: number
}

type PCSession = {
  duration_minutes: number
  category: string
}

type ScoreWeights = {
  sleep: number
  exercise: number
  habits: number
  digital: number
  study: number
  mood: number
  health: number
}

const DEFAULT_WEIGHTS: ScoreWeights = {
  sleep: 0.2,
  exercise: 0.15,
  habits: 0.15,
  digital: 0.2,
  study: 0.1,
  mood: 0.1,
  health: 0.1,
}

export function calculatePhysicalScore(
  lifeDay: LifeDay,
  timeBlocks: TimeBlock[],
  weights: Partial<ScoreWeights> = {},
): number {
  const w = { ...DEFAULT_WEIGHTS, ...weights }
  let score = 0
  let totalWeight = 0

  // Sleep score (0-100)
  if (lifeDay.sleep_hours !== null) {
    let sleepScore = 0
    const hours = lifeDay.sleep_hours

    // Optimal: 7-9 hours
    if (hours >= 7 && hours <= 9) {
      sleepScore = 100
    } else if (hours >= 6 && hours < 7) {
      sleepScore = 80
    } else if (hours >= 9 && hours <= 10) {
      sleepScore = 80
    } else if (hours >= 5 && hours < 6) {
      sleepScore = 60
    } else if (hours >= 10 && hours <= 11) {
      sleepScore = 60
    } else {
      sleepScore = 40
    }

    // Bonus for on-time sleep and wake
    if (lifeDay.sleep_on_time) sleepScore = Math.min(100, sleepScore + 10)
    if (lifeDay.wake_on_time) sleepScore = Math.min(100, sleepScore + 10)

    score += sleepScore * w.sleep
    totalWeight += w.sleep
  }

  // Exercise score (0-100)
  const exerciseBlocks = timeBlocks.filter((b) => b.type === "exercise")
  if (exerciseBlocks.length > 0) {
    const totalExercise = exerciseBlocks.reduce((sum, b) => sum + (b.duration_minutes || 0), 0)
    let exerciseScore = 0

    if (totalExercise >= 60) {
      exerciseScore = 100
    } else if (totalExercise >= 30) {
      exerciseScore = 80
    } else if (totalExercise >= 15) {
      exerciseScore = 60
    } else {
      exerciseScore = 40
    }

    // Bonus for on-time exercise
    const onTimeCount = exerciseBlocks.filter((b) => b.on_time).length
    if (onTimeCount > 0) exerciseScore = Math.min(100, exerciseScore + 10)

    score += exerciseScore * w.exercise
    totalWeight += w.exercise
  }

  // Habits score (brush, no-fap, meals, bath)
  let habitsScore = 0
  let habitsCount = 0

  if (lifeDay.brush_morning_done !== null) {
    habitsScore += lifeDay.brush_morning_done ? (lifeDay.brush_morning_on_time ? 100 : 80) : 0
    habitsCount++
  }

  if (lifeDay.brush_night_done !== null) {
    habitsScore += lifeDay.brush_night_done ? (lifeDay.brush_night_on_time ? 100 : 80) : 0
    habitsCount++
  }

  if (lifeDay.no_fap_success !== null) {
    habitsScore += lifeDay.no_fap_success ? 100 : 0
    habitsCount++
  }

  const mealBlocks = timeBlocks.filter((b) => b.type === "meal")
  if (mealBlocks.length > 0) {
    const onTimeMeals = mealBlocks.filter((b) => b.on_time).length
    habitsScore += (onTimeMeals / mealBlocks.length) * 100
    habitsCount++
  }

  if (habitsCount > 0) {
    score += (habitsScore / habitsCount) * w.habits
    totalWeight += w.habits
  }

  // Study score (0-100)
  if (lifeDay.study_minutes !== null) {
    let studyScore = 0
    const minutes = lifeDay.study_minutes

    if (minutes >= 180) {
      studyScore = 100
    } else if (minutes >= 120) {
      studyScore = 80
    } else if (minutes >= 60) {
      studyScore = 60
    } else if (minutes > 0) {
      studyScore = 40
    }

    score += studyScore * w.study
    totalWeight += w.study
  }

  return totalWeight > 0 ? Math.round((score / totalWeight) * 100) : 0
}

export function calculateDigitalScore(
  androidUsage: DigitalUsage | null,
  pcSessions: PCSession[],
  weights: Partial<ScoreWeights> = {},
): number {
  const w = { ...DEFAULT_WEIGHTS, ...weights }

  let totalMinutes = 0
  let productiveMinutes = 0

  if (androidUsage) {
    totalMinutes += androidUsage.raw_screen_minutes || 0
  }

  pcSessions.forEach((session) => {
    const duration = session.duration_minutes || 0
    totalMinutes += duration

    if (["coding", "study", "tests"].includes(session.category)) {
      productiveMinutes += duration
    }
  })

  // Digital discipline score (0-100)
  let digitalScore = 0

  // Penalize high screen time
  if (totalMinutes <= 180) {
    digitalScore = 100
  } else if (totalMinutes <= 300) {
    digitalScore = 80
  } else if (totalMinutes <= 420) {
    digitalScore = 60
  } else if (totalMinutes <= 540) {
    digitalScore = 40
  } else {
    digitalScore = 20
  }

  // Bonus for productive usage
  if (totalMinutes > 0) {
    const productiveRatio = productiveMinutes / totalMinutes
    digitalScore = Math.min(100, digitalScore + productiveRatio * 20)
  }

  return Math.round(digitalScore)
}

export function calculateHealthScore(activeEpisodes: HealthEpisode[], weights: Partial<ScoreWeights> = {}): number {
  if (activeEpisodes.length === 0) {
    return 100
  }

  // Penalize based on active episodes and their severity
  let penalty = 0

  activeEpisodes.forEach((episode) => {
    const severityPenalty = (episode.severity / 10) * 50 // Max 50 points per episode
    penalty += severityPenalty
  })

  const healthScore = Math.max(0, 100 - penalty)
  return Math.round(healthScore)
}

export function calculateLifeScore(
  physicalScore: number,
  digitalScore: number,
  healthScore: number,
  journalEntry: JournalEntry | null,
  weights: Partial<ScoreWeights> = {},
): number {
  const w = { ...DEFAULT_WEIGHTS, ...weights }

  let score = 0
  let totalWeight = 0

  // Physical component
  score += physicalScore * (w.sleep + w.exercise + w.habits + w.study)
  totalWeight += w.sleep + w.exercise + w.habits + w.study

  // Digital component
  score += digitalScore * w.digital
  totalWeight += w.digital

  // Health component
  score += healthScore * w.health
  totalWeight += w.health

  // Mood component (from journal)
  if (journalEntry) {
    const moodScore = (journalEntry.rating / 10) * 100
    score += moodScore * w.mood
    totalWeight += w.mood
  }

  return totalWeight > 0 ? Math.round(score / totalWeight) : 0
}
