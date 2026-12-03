const SOUND_STORAGE_KEY = "gobuildChatSoundMuted";

let audioContext = null;
let audioUnlocked = false;

const getAudioContext = () => {
  if (typeof window === "undefined") {
    return null;
  }

  const AudioContextClass =
    window.AudioContext || window.webkitAudioContext;

  if (!AudioContextClass) {
    return null;
  }

  if (!audioContext || audioContext.state === "closed") {
    audioContext = new AudioContextClass();
  }

  return audioContext;
};

export const isChatSoundMuted = () => {
  if (typeof window === "undefined") {
    return false;
  }

  return (
    window.localStorage.getItem(SOUND_STORAGE_KEY) === "true"
  );
};

export const setChatSoundMuted = (muted) => {
  if (typeof window === "undefined") {
    return;
  }

  window.localStorage.setItem(
    SOUND_STORAGE_KEY,
    String(Boolean(muted))
  );
};

export const unlockChatNotificationSound = async () => {
  if (isChatSoundMuted()) {
    return false;
  }

  try {
    const context = getAudioContext();

    if (!context) {
      return false;
    }

    if (context.state === "suspended") {
      await context.resume();
    }

    audioUnlocked = context.state === "running";

    return audioUnlocked;
  } catch (error) {
    console.warn(
      "Unable to unlock chat notification sound:",
      error
    );

    return false;
  }
};

const createTone = ({
  context,
  frequency,
  startsAt,
  duration,
  volume,
}) => {
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = "sine";

  oscillator.frequency.setValueAtTime(
    frequency,
    startsAt
  );

  gainNode.gain.setValueAtTime(
    0.0001,
    startsAt
  );

  gainNode.gain.exponentialRampToValueAtTime(
    volume,
    startsAt + 0.015
  );

  gainNode.gain.exponentialRampToValueAtTime(
    0.0001,
    startsAt + duration
  );

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  oscillator.start(startsAt);
  oscillator.stop(startsAt + duration);
};

export const playChatNotificationSound = async ({
  variant = "message",
} = {}) => {
  if (isChatSoundMuted()) {
    return false;
  }

  try {
    let context = getAudioContext();

    if (!context) {
      return false;
    }

    if (!audioUnlocked || context.state === "suspended") {
      await unlockChatNotificationSound();
      context = getAudioContext();
    }

    if (!context || context.state !== "running") {
      return false;
    }

    const now = context.currentTime + 0.02;

    if (variant === "new-conversation") {
      createTone({
        context,
        frequency: 523.25,
        startsAt: now,
        duration: 0.18,
        volume: 0.14,
      });

      createTone({
        context,
        frequency: 659.25,
        startsAt: now + 0.16,
        duration: 0.18,
        volume: 0.14,
      });

      createTone({
        context,
        frequency: 783.99,
        startsAt: now + 0.32,
        duration: 0.24,
        volume: 0.15,
      });

      return true;
    }

    createTone({
      context,
      frequency: 659.25,
      startsAt: now,
      duration: 0.16,
      volume: 0.12,
    });

    createTone({
      context,
      frequency: 880,
      startsAt: now + 0.17,
      duration: 0.22,
      volume: 0.13,
    });

    return true;
  } catch (error) {
    console.warn(
      "Unable to play chat notification sound:",
      error
    );

    return false;
  }
};

export const installChatSoundUnlockListeners = () => {
  if (typeof window === "undefined") {
    return () => {};
  }

  const unlock = () => {
    void unlockChatNotificationSound();
  };

  window.addEventListener("pointerdown", unlock, {
    passive: true,
  });

  window.addEventListener("keydown", unlock);

  return () => {
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
};