(() => {
  const dialog = document.querySelector('#hollow-opening');
  const video = dialog.querySelector('video');
  const skip = dialog.querySelector('[data-skip]');
  const play = dialog.querySelector('[data-play]');
  const smaller = dialog.querySelector('[data-smaller]');
  const prompt = dialog.querySelector('.opening-prompt');
  const loadMessage = dialog.querySelector('#opening-load-message');
  const buffering = dialog.querySelector('#opening-buffering');
  const bufferMessage = buffering.querySelector('[role="status"]');
  const bufferSmaller = buffering.querySelector('[data-buffer-smaller]');
  const pausedQuality = dialog.querySelector('[data-paused-quality]');
  const transcript = dialog.querySelector('#opening-transcript');
  const replayLine = transcript.querySelector('[data-replay-line]');
  const replayAgain = dialog.querySelector('[data-replay-again]');
  const letterSize = dialog.querySelector('[data-letter-size]');
  const captionSize = dialog.querySelector('[data-caption-size]');
  const textSizeButtons = [letterSize, captionSize];
  const read = dialog.querySelector('[data-read]');
  const findLine = dialog.querySelector('[data-find-line]');
  const toggle = dialog.querySelector('[data-toggle]');
  const captions = dialog.querySelector('[data-captions]');
  const captionLine = dialog.querySelector('#opening-caption-line');
  const mute = dialog.querySelector('[data-mute]');
  const speed = dialog.querySelector('[data-speed]');
  const rewind = dialog.querySelector('[data-rewind]');
  const forward = dialog.querySelector('[data-forward]');
  const position = dialog.querySelector('#opening-position-slider');
  const time = dialog.querySelector('[data-time]');
  const track = video.addTextTrack('captions', 'English', 'en');
  track.mode = 'disabled';
  const letterParagraphs = Array.from(transcript.querySelectorAll('[data-start]'));
  const clearCurrentLetterLine = () => {
    const line = transcript.querySelector('p[aria-current]');
    line?.removeAttribute('aria-current');
    line?.removeAttribute('tabindex');
    replayLine.hidden = true;
    findLine.hidden = true;
    findLine.textContent = 'Find line';
    findLine.setAttribute('aria-label', 'Find spoken line');
  };
  const scrollToLetterLine = (line) => {
    prompt.scrollTop += line.getBoundingClientRect().top - prompt.getBoundingClientRect().top - 12;
  };
  const getReadingPlace = () => {
    const scrollTop = prompt.scrollTop;
    const readerTop = prompt.getBoundingClientRect().top;
    const paragraph = scrollTop > 0 && letterParagraphs.find(line => line.getBoundingClientRect().bottom > readerTop);
    if (!paragraph) return { scrollTop };
    const bounds = paragraph.getBoundingClientRect();
    return { scrollTop, paragraph, progress: (readerTop - bounds.top) / bounds.height };
  };
  const restoreReadingPlace = ({ scrollTop, paragraph, progress }) => {
    prompt.scrollTop = scrollTop;
    if (paragraph) {
      const bounds = paragraph.getBoundingClientRect();
      prompt.scrollTop += bounds.top + progress * bounds.height - prompt.getBoundingClientRect().top;
    }
  };
  const readingPlaceKey = 'hollow-opening-reading-place';
  const readSavedPlace = (key) => {
    try {
      const { scrollTop, lineStart, progress } = JSON.parse(sessionStorage.getItem(key)) ?? {};
      if (!Number.isFinite(scrollTop) || scrollTop < 0) return null;
      if (scrollTop === 0 && lineStart === undefined) return { scrollTop };
      const paragraph = letterParagraphs.find(line => line.dataset.start === lineStart);
      return paragraph && Number.isFinite(progress) && progress < 1 ? { scrollTop, paragraph, progress } : null;
    } catch {
      return null;
    }
  };
  const saveReadingPlace = (key, place) => {
    try {
      if (!place) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({
        scrollTop: place.scrollTop,
        lineStart: place.paragraph?.dataset.start,
        progress: place.progress,
      }));
    } catch {
      // The letter still remembers the current reading place when storage is blocked.
    }
  };
  const cueByParagraph = new Map();
  const captionByCue = new Map();
  for (const paragraph of letterParagraphs) {
    const text = paragraph.textContent.split('\n').map(line => line.trim()).join('\n');
    const cue = new VTTCue(Number(paragraph.dataset.start), Number(paragraph.dataset.end), text);
    cueByParagraph.set(paragraph, cue);
    const caption = cue.getCueAsHTML().textContent;
    const speaker = paragraph.querySelector('strong')?.textContent.trim();
    if (speaker && caption.startsWith(speaker)) {
      const label = document.createElement('strong');
      label.textContent = speaker;
      captionByCue.set(cue, [label, caption.slice(speaker.length)]);
    } else {
      captionByCue.set(cue, [caption]);
    }
    track.addCue(cue);
  }
  const canvas = document.querySelector('#canvas');
  const smallerSource = 'hollow-opening-data-saver-1203.mp4';
  const fullSource = 'hollow-opening-story-web-1202.mp4';
  const qualityKey = 'hollow-opening-video-quality';
  let preferredQuality = null;
  const prefersReducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const preferSmallerOpening = () => {
    if (preferredQuality !== null) return preferredQuality === 'small';
    const connection = navigator.connection;
    return connection?.saveData || ['slow-2g', '2g', '3g'].includes(connection?.effectiveType);
  };
  const captionsKey = 'hollow-opening-captions';
  // 12-06: phones are often on silent or in public, and the letter is the story: captions start on there.
  const onPhone = matchMedia('(pointer: coarse)').matches;
  const speedKey = 'hollow-opening-speed';
  const letterSizeKey = 'hollow-opening-large-letter';
  const setLetterSize = (large) => {
    dialog.toggleAttribute('data-large-letter', large);
    textSizeButtons.forEach(button => button.setAttribute('aria-pressed', String(large)));
  };
  let captionPreference = null;
  let slowPlayback = false;
  try {
    const stored = localStorage.getItem(captionsKey);
    if (stored === 'on' || stored === 'off') captionPreference = stored === 'on';
    slowPlayback = localStorage.getItem(speedKey) === '0.8';
    setLetterSize(localStorage.getItem(letterSizeKey) === 'on');
    const quality = localStorage.getItem(qualityKey);
    if (quality === 'small' || quality === 'full') preferredQuality = quality;
  } catch {
    // Opening controls work even when the browser blocks storage.
  }
  const toggleTextSize = () => {
    const place = dialog.hasAttribute('data-reading') ? getReadingPlace() : null;
    const large = !dialog.hasAttribute('data-large-letter');
    setLetterSize(large);
    if (place) restoreReadingPlace(place);
    try {
      if (large) localStorage.setItem(letterSizeKey, 'on');
      else localStorage.removeItem(letterSizeKey);
    } catch {
      // Keep the choice for this page even when storage is blocked.
    }
  };
  letterSize.addEventListener('click', toggleTextSize);
  const applyPlaybackSpeed = () => {
    const rate = slowPlayback ? 0.8 : 1;
    video.defaultPlaybackRate = rate;
    video.playbackRate = rate;
    video.preservesPitch = true;
    speed.textContent = slowPlayback ? '0.8×' : '1×';
    speed.setAttribute('aria-pressed', String(slowPlayback));
  };
  let pausedCaptionCue = null;
  const renderCaptions = () => {
    const cues = pausedCaptionCue && track.mode !== 'disabled' ? [pausedCaptionCue] : track.activeCues;
    const content = [];
    for (const cue of Array.from(cues ?? [])) {
      const parts = captionByCue.get(cue);
      if (!parts || !parts[0]) continue;
      if (content.length > 0) content.push('\n');
      content.push(...parts);
    }
    captionLine.replaceChildren(...content);
    captionLine.hidden = content.length === 0;
  };
  track.addEventListener('cuechange', renderCaptions);
  const setCaptions = (enabled) => {
    track.mode = enabled ? 'hidden' : 'disabled';
    renderCaptions();
    captions.setAttribute('aria-pressed', String(enabled));
  };
  const setMuted = (muted) => {
    video.muted = muted;
    mute.textContent = muted ? 'Unmute' : 'Mute';
    mute.setAttribute('aria-label', muted ? 'Unmute opening video' : 'Mute opening video');
  };
  const saveCaptionPreference = (preference) => {
    captionPreference = preference;
    try {
      if (preference === null) localStorage.removeItem(captionsKey);
      else localStorage.setItem(captionsKey, preference ? 'on' : 'off');
    } catch {
      // Keep the choice for this page even when storage is blocked.
    }
  };
  window.hollowGetOpeningCaptionMode = () => captionPreference === null ? 0 : captionPreference ? 1 : 2;
  window.hollowSetOpeningCaptionMode = (mode) => {
    if (mode === 0) saveCaptionPreference(null);
    else if (mode === 1 || mode === 2) saveCaptionPreference(mode === 1);
  };
  let showing = false;
  window.hollowPrepareOpening = () => {
    if (window.hollowHasContinue !== false || showing || document.hidden || video.hasAttribute('src') ||
        preferSmallerOpening() || prefersReducedMotion()) return;
    video.preload = 'metadata';
    video.src = fullSource;
  };
  const houseTransition = document.querySelector('#house-transition');
  let houseTimeout;
  window.hollowHouseWelcomeReady = (afterPaint) => {
    if (houseTransition.hidden) return false;
    clearTimeout(houseTimeout);
    requestAnimationFrame(() => {
      houseTransition.hidden = true;
      requestAnimationFrame(afterPaint);
    });
    return true;
  };
  const openingVoices = new Map([
    ['res://art/story-voice/wisp-arrival.mp3', ['hollow-wisp-welcome-voice-1130.mp3', 134637]],
    ['res://art/mara-voice/opening-letter.mp3', ['hollow-mara-opening-voice-1130.mp3', 112077]],
  ]);
  const preparedVoices = new Map();

  const prepareOpeningVoices = () => {
    for (const [path, [url]] of openingVoices) {
      if (preparedVoices.has(path)) continue;
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = url;
      preparedVoices.set(path, audio);
    }
  };

  window.hollowTakeOpeningVoice = (path, bytes) => {
    const audio = preparedVoices.get(path);
    if (!audio) return null;
    preparedVoices.delete(path);
    if (openingVoices.get(path)[1] === bytes && audio.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) {
      return audio;
    }
    audio.removeAttribute('src');
    audio.load();
    return null;
  };

  const formatTime = (seconds) => {
    const whole = Math.floor(seconds);
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
  };

  const showTime = (seconds, duration) => {
    const elapsed = formatTime(seconds);
    const total = formatTime(duration);
    time.textContent = duration > 0 ? `${elapsed} / ${total}` : elapsed;
    position.setAttribute('aria-valuetext', duration > 0 ? `${elapsed} of ${total}` : elapsed);
  };

  window.hollowPlayOpening = (onFinish, volume, replay = false, readFirst = false) => {
    if (showing || typeof dialog.showModal !== 'function') return false;
    try {
      dialog.showModal();
    } catch {
      return false;
    }
    showing = true;
    const events = new AbortController();
    const { signal } = events;
    let timeout;
    let loadingTimer;
    let pausedForResume = false;
    let loadFailed = false;
    let source = preferSmallerOpening() ? smallerSource : fullSource;
    let reading = false;
    const bookmarkKey = replay ? `${readingPlaceKey}-replay` : readingPlaceKey;
    let readingPlace = readSavedPlace(bookmarkKey);
    let readingSaveTimer;
    let readerViewport;
    let readerScrollTop;
    let placeBeforeFind = null;
    let videoRequested = false;
    let playRequest;
    let seekInFlight = false;
    let pendingSeek = null;
    let retryPosition = null;
    let lineReplay = null;
    let replayToResume = null;
    let replayFrame = null;
    // 12-06: seconds of Mara's letter actually played (a drag past it doesn't count as hearing it).
    const letterEnd = Math.max(...letterParagraphs.map((line) => Number(line.dataset.end) || 0));
    let letterPlayed = 0;
    let lastTick = null;

    const currentLetterLine = () => {
      if (!videoRequested) return null;
      const elapsed = pendingSeek ?? retryPosition ?? video.currentTime;
      return letterParagraphs.reduce((latest, paragraph) =>
        Number(paragraph.dataset.start) <= elapsed ? paragraph : latest, null);
    };
    const canSeek = () => !loadFailed && retryPosition === null && Number.isFinite(video.duration) && video.duration > 0;
    const canReplayLine = () => canSeek() && !seekInFlight && pendingSeek === null && !video.seeking;
    const showPausedReplay = (completedCue = null) => {
      const cue = completedCue ?? cueByParagraph.get(currentLetterLine());
      if (!cue || !canReplayLine()) {
        clearLineReplay();
        return;
      }
      lineReplay = cue;
      const label = completedCue ? 'Replay again' : 'Replay line';
      replayAgain.textContent = label;
      replayAgain.title = `${label} (Alt+R)`;
      replayAgain.hidden = false;
      pausedCaptionCue = cue;
      renderCaptions();
    };
    const clearLineReplay = () => {
      lineReplay = null;
      replayToResume = null;
      replayAgain.hidden = true;
      if (pausedCaptionCue) {
        pausedCaptionCue = null;
        renderCaptions();
      }
      if (replayFrame !== null) video.cancelVideoFrameCallback(replayFrame);
      replayFrame = null;
    };
    const replayForResume = () => replayToResume ?? (replayAgain.hidden ? lineReplay : null);

    const updatePosition = () => {
      const duration = Number.isFinite(video.duration) ? video.duration : 0;
      const elapsed = pendingSeek ?? retryPosition ?? video.currentTime;
      position.disabled = reading || !canSeek();
      rewind.disabled = position.disabled;
      forward.disabled = position.disabled;
      const hidePlaybackOptions = !videoRequested || reading || loadFailed;
      mute.hidden = hidePlaybackOptions;
      speed.hidden = hidePlaybackOptions;
      captionSize.hidden = hidePlaybackOptions;
      position.max = String(duration || 1);
      position.value = String(elapsed);
      showTime(elapsed, duration);
    };

    // Leave a frame at the end so seeking while paused cannot finish the intro.
    const seekTarget = seconds => Math.min(seconds, Math.max(0, video.duration - 0.1));
    const seekTo = (seconds) => {
      const target = seekTarget(seconds);
      if (Math.abs(video.currentTime - target) < 0.001) return;
      seekInFlight = true;
      video.currentTime = target;
    };

    const requestSeek = (seconds) => {
      if (position.disabled) return;
      if (video.seeking) {
        clearLineReplay();
        pendingSeek = seconds;
      } else {
        const seekWasPending = seekInFlight || pendingSeek !== null;
        pendingSeek = null;
        seekInFlight = false;
        seekTo(seconds);
        if (seekInFlight) clearLineReplay();
        else if (seekWasPending && pausedForResume) showPausedReplay();
      }
      updatePosition();
    };

    const seekBy = (seconds) => {
      const target = (pendingSeek ?? video.currentTime) + seconds;
      requestSeek(Math.max(0, Math.min(video.duration, target)));
    };

    const clearLoading = () => {
      clearTimeout(timeout);
      timeout = undefined;
      clearTimeout(loadingTimer);
      loadingTimer = undefined;
      buffering.hidden = true;
    };

    const finish = (keepBookmark = false) => {
      if (signal.aborted) return;
      // 12-06: tell the house whether Mara's letter was heard, so it doesn't open the same letter again.
      if (!replay) {
        window.hollowLetterHeard = reading || letterPlayed >= letterEnd * 0.8;
      }
      events.abort();
      clearTimeout(readingSaveTimer);
      saveReadingPlace(bookmarkKey, keepBookmark ? originalReadingPlace() : null);
      clearLoading();
      clearLineReplay();
      clearCurrentLetterLine();
      dialog.removeAttribute('data-video-paused');
      showing = false;
      video.pause();
      video.removeAttribute('src');
      video.removeAttribute('poster');
      video.load();
      if (!replay) {
        houseTransition.hidden = false;
        houseTimeout = setTimeout(() => { houseTransition.hidden = true; }, 30000);
      }
      dialog.close();
      canvas.focus({ preventScroll: true });
      onFinish();
    };

    const offerPlay = (retry = false) => {
      clearLoading();
      const interruptedCue = replayForResume();
      clearLineReplay();
      replayToResume = interruptedCue;
      dialog.removeAttribute('data-video-paused');
      toggle.hidden = true;
      play.hidden = false;
      smaller.hidden = !retry || source === smallerSource;
      loadMessage.hidden = !retry;
      transcript.hidden = true;
      updateReadButton();
      play.textContent = retry ? 'Retry intro' : 'Play intro';
      if (retry) play.setAttribute('aria-describedby', loadMessage.id);
      else play.removeAttribute('aria-describedby');
      prompt.hidden = false;
      play.focus({ preventScroll: true });
    };

    const offerRetry = () => {
      if (loadFailed) return;
      retryPosition ??= pendingSeek ?? video.currentTime;
      loadFailed = true;
      replayLine.hidden = true;
      playRequest = null;
      seekInFlight = false;
      pendingSeek = null;
      video.pause();
      updatePosition();
      if (reading) updateReadButton();
      else offerPlay(true);
    };

    const armTimeout = () => {
      if (loadFailed || pausedForResume || !prompt.hidden) return;
      // Repeated waiting events must not postpone a retry within the same buffering stage.
      timeout ??= setTimeout(offerRetry, 15000);
      loadingTimer ??= setTimeout(() => {
        bufferMessage.textContent = retryPosition > 0 ? 'Finding your place…' : 'Loading video…';
        bufferSmaller.hidden = source === smallerSource;
        buffering.hidden = false;
      }, 400);
    };

    const requestVideo = () => {
      if (videoRequested) return;
      videoRequested = true;
      video.poster = 'hollow-opening-poster-1203.webp';
      captions.hidden = false;
      setCaptions(captionPreference ?? (video.muted || onPhone));
      if (video.getAttribute('src') !== source || video.error) video.src = source;
    };

    const start = (replayCue = replayForResume()) => {
      clearLoading();
      clearLineReplay();
      lineReplay = replayCue;
      requestVideo();
      const sourceChanged = video.getAttribute('src') !== source;
      if (loadFailed || sourceChanged) {
        retryPosition ??= pendingSeek ?? video.currentTime;
        pendingSeek = null;
        seekInFlight = false;
        loadFailed = false;
        transcript.open = false;
        if (sourceChanged) video.src = source;
        else video.load();
        applyPlaybackSpeed();
      }
      updatePosition();
      pausedForResume = false;
      dialog.removeAttribute('data-video-paused');
      updateReadButton();
      prompt.hidden = true;
      armTimeout();
      const request = video.play();
      playRequest = request;
      request.catch((error) => {
        if (signal.aborted || playRequest !== request) return;
        if (error.name === 'NotAllowedError') offerPlay();
        else offerRetry();
      });
      if (lineReplay && typeof video.requestVideoFrameCallback === 'function') {
        replayFrame = video.requestVideoFrameCallback(checkReplayFrame);
      }
    };

    const pausePlayback = (completedCue = null) => {
      const interruptedCue = pausedForResume ? replayToResume : lineReplay;
      pausedForResume = true;
      playRequest = null;
      clearLoading();
      clearLineReplay();
      video.pause();
      prompt.hidden = true;
      toggle.hidden = false;
      toggle.textContent = 'Resume';
      dialog.setAttribute('data-video-paused', '');
      if (dialog.scrollTop > 0 && matchMedia('(orientation: landscape) and (max-width: 480px) and (max-height: 240px)').matches) {
        dialog.scrollTop = 0;
      }
      pausedQuality.hidden = !videoRequested;
      pausedQuality.textContent = source === smallerSource ? 'Full quality' : 'Smaller video';
      pausedQuality.title = source === smallerSource ? 'Resume with full-quality video' : 'Resume with a smaller video';
      showPausedReplay(completedCue);
      if (!completedCue) replayToResume = interruptedCue;
    };

    const checkReplayEnd = () => {
      if (lineReplay && retryPosition === null && !video.paused && !video.seeking && !seekInFlight
        && video.currentTime >= lineReplay.endTime) {
        pausePlayback(lineReplay);
      }
    };
    const checkReplayFrame = () => {
      replayFrame = null;
      checkReplayEnd();
      if (lineReplay && replayAgain.hidden) replayFrame = video.requestVideoFrameCallback(checkReplayFrame);
    };
    const focusVideoView = () => {
      dialog.scrollTop = 0;
      dialog.focus({ preventScroll: true });
    };

    const playLine = (range) => {
      focusVideoView();
      requestSeek(range.startTime);
      start(range);
    };

    const togglePlayback = () => {
      if (pausedForResume) start();
      else pausePlayback();
    };

    const updateReadButton = () => {
      dialog.toggleAttribute('data-reading', reading);
      let label = 'Back to video';
      if (loadFailed) label = 'Back to retry';
      else if (!videoRequested) label = 'Watch video';
      const resumeLetter = replay && readingPlace?.scrollTop > 0;
      read.textContent = reading ? label : resumeLetter ? 'Resume letter' : 'Letter';
      const readLabel = reading ? label : resumeLetter ? 'Resume Mara’s letter' : 'Read Mara’s letter';
      read.setAttribute('aria-label', readLabel);
      read.title = `${readLabel} (Alt+L)`;
      if (replay) skip.textContent = 'Back to title';
      else skip.textContent = reading ? 'Enter house' : 'Skip intro';
    };

    const readerViewportSize = () => `${window.innerWidth}x${window.innerHeight}`;
    const originalReadingPlace = () => {
      if (placeBeforeFind) return placeBeforeFind;
      if (reading && readerViewport === readerViewportSize() && readerScrollTop !== prompt.scrollTop) return getReadingPlace();
      return readingPlace;
    };
    const rememberReadingPlace = () => {
      clearTimeout(readingSaveTimer);
      saveReadingPlace(bookmarkKey, originalReadingPlace());
    };
    window.addEventListener('pagehide', rememberReadingPlace, { signal });
    const closeTranscript = () => {
      readingPlace = originalReadingPlace();
      placeBeforeFind = null;
      clearCurrentLetterLine();
      reading = false;
      rememberReadingPlace();
      transcript.open = false;
      transcript.hidden = true;
      if (loadFailed) {
        offerPlay(true);
        return;
      }
      prompt.hidden = true;
      toggle.hidden = false;
      updateReadButton();
      updatePosition();
      toggle.focus({ preventScroll: true });
    };

    const updateLetterReplay = () => {
      const line = transcript.querySelector('p[aria-current]');
      if (!line || !canReplayLine()) {
        replayLine.hidden = true;
        return;
      }
      line.after(replayLine);
      replayLine.hidden = false;
    };

    prompt.addEventListener('scroll', () => {
      if (!reading || readerViewport !== readerViewportSize() || readerScrollTop === prompt.scrollTop) return;
      readerScrollTop = prompt.scrollTop;
      readingPlace = getReadingPlace();
      if (!placeBeforeFind) {
        clearTimeout(readingSaveTimer);
        readingSaveTimer = setTimeout(rememberReadingPlace, 350);
      }
    }, { passive: true, signal });
    window.addEventListener('resize', () => {
      if (!reading || readerViewport === readerViewportSize()) return;
      readerViewport = readerViewportSize();
      if (readingPlace) restoreReadingPlace(readingPlace);
      readerScrollTop = prompt.scrollTop;
    }, { signal });

    const openTranscript = () => {
      pausePlayback();
      reading = true;
      toggle.hidden = true;
      play.hidden = true;
      smaller.hidden = true;
      loadMessage.hidden = true;
      transcript.hidden = false;
      transcript.open = true;
      prompt.hidden = false;
      updateReadButton();
      updatePosition();
      const currentLine = currentLetterLine();
      currentLine?.setAttribute('aria-current', 'true');
      findLine.hidden = !currentLine;
      updateLetterReplay();
      if (readingPlace) {
        restoreReadingPlace(readingPlace);
      } else {
        prompt.scrollTop = 0;
        if (currentLine && currentLine !== letterParagraphs[0]) scrollToLetterLine(currentLine);
      }
      const focusTarget = prompt.scrollTop > 0 ? prompt : transcript.querySelector('summary');
      focusTarget.focus({ preventScroll: true });
      readerViewport = readerViewportSize();
      readerScrollTop = prompt.scrollTop;
      readingPlace ??= getReadingPlace();
    };

    const toggleLetter = () => {
      if (reading) {
        closeTranscript();
        if (!videoRequested) start();
      } else {
        openTranscript();
      }
    };
    read.addEventListener('click', toggleLetter, { signal });
    findLine.addEventListener('click', () => {
      if (placeBeforeFind) {
        restoreReadingPlace(placeBeforeFind);
        placeBeforeFind = null;
        findLine.textContent = 'Find line';
        findLine.setAttribute('aria-label', 'Find spoken line');
        findLine.hidden = !transcript.querySelector('p[aria-current]');
        prompt.focus({ preventScroll: true });
        return;
      }
      const line = transcript.querySelector('p[aria-current]');
      if (!line) return;
      const place = getReadingPlace();
      scrollToLetterLine(line);
      if (Math.abs(prompt.scrollTop - place.scrollTop) > 1) {
        placeBeforeFind = place;
        findLine.textContent = 'My place';
        findLine.setAttribute('aria-label', 'Return to reading place');
      }
      line.tabIndex = -1;
      line.focus({ preventScroll: true });
    }, { signal });
    replayLine.addEventListener('click', () => {
      const cue = cueByParagraph.get(transcript.querySelector('p[aria-current]'));
      if (!reading || replayLine.hidden || !cue) return;
      closeTranscript();
      playLine(cue);
    }, { signal });
    replayAgain.addEventListener('click', () => {
      if (replayAgain.hidden || !lineReplay) return;
      playLine(lineReplay);
    }, { signal });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) return;
      rememberReadingPlace();
      if (!pausedForResume && prompt.hidden && !video.ended) pausePlayback();
    }, { signal });
    skip.addEventListener('click', () => finish(replay), { signal });
    play.addEventListener('click', () => {
      focusVideoView();
      start();
    }, { signal });
    const switchVideoSource = (nextSource) => {
      source = nextSource;
      focusVideoView();
      start();
    };
    const startSmaller = () => switchVideoSource(smallerSource);
    smaller.addEventListener('click', startSmaller, { signal });
    bufferSmaller.addEventListener('click', startSmaller, { signal });
    pausedQuality.addEventListener('click', () => {
      preferredQuality = source === smallerSource ? 'full' : 'small';
      try {
        localStorage.setItem(qualityKey, preferredQuality);
      } catch {
        // Keep the choice for this page even when storage is blocked.
      }
      switchVideoSource(preferredQuality === 'small' ? smallerSource : fullSource);
    }, { signal });
    toggle.addEventListener('click', () => {
      if (pausedForResume && dialog.scrollTop > 0) focusVideoView();
      togglePlayback();
    }, { signal });
    video.addEventListener('click', () => {
      if (!toggle.hidden && prompt.hidden) togglePlayback();
    }, { signal });
    position.addEventListener('input', () => requestSeek(position.valueAsNumber), { signal });
    rewind.addEventListener('click', () => seekBy(-5), { signal });
    forward.addEventListener('click', () => seekBy(5), { signal });
    const toggleCaptions = () => {
      saveCaptionPreference(track.mode === 'disabled');
      setCaptions(captionPreference);
    };
    captions.addEventListener('click', toggleCaptions, { signal });
    captionSize.addEventListener('click', () => {
      toggleTextSize();
      if (track.mode === 'disabled') {
        saveCaptionPreference(true);
        setCaptions(true);
      }
    }, { signal });
    mute.addEventListener('click', () => {
      const muted = !video.muted;
      if (!muted && video.volume === 0) video.volume = 0.5;
      setMuted(muted);
      if (captionPreference === null) setCaptions(muted || onPhone);
    }, { signal });
    speed.addEventListener('click', () => {
      slowPlayback = !slowPlayback;
      applyPlaybackSpeed();
      try {
        if (slowPlayback) localStorage.setItem(speedKey, '0.8');
        else localStorage.removeItem(speedKey);
      } catch {
        // Keep the choice for this page even when storage is blocked.
      }
    }, { signal });
    const escapeOpening = () => {
      if (reading && videoRequested) closeTranscript();
      else if (replay) finish(true);
      else if (!pausedForResume && prompt.hidden && !video.ended) {
        pausePlayback();
        toggle.focus({ preventScroll: true });
      }
    };
    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      escapeOpening();
    }, { signal });
    dialog.addEventListener('keydown', (event) => {
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        if (!event.repeat) escapeOpening();
        return;
      }
      const altShortcut = event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
      if (event.code === 'KeyL' && altShortcut) {
        event.preventDefault();
        if (!event.repeat) toggleLetter();
        return;
      }
      if (event.code === 'KeyC' && altShortcut && !captions.hidden && prompt.hidden) {
        event.preventDefault();
        if (!event.repeat) toggleCaptions();
        return;
      }
      if (event.code === 'KeyR' && altShortcut) {
        const replayButton = reading ? replayLine : replayAgain;
        if (!replayButton.hidden) {
          event.preventDefault();
          if (!event.repeat) replayButton.click();
        }
        return;
      }
      const arrow = event.key === 'ArrowLeft' || event.key === 'ArrowRight';
      const modified = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
      if (arrow && !modified && !position.disabled && prompt.hidden && event.target !== position) {
        event.preventDefault();
        if (!event.repeat) seekBy(event.key === 'ArrowLeft' ? -5 : 5);
        return;
      }
      if (!toggle.hidden && event.code === 'Space' && (event.target === dialog || event.target === video)) {
        event.preventDefault();
        if (!event.repeat) togglePlayback();
      }
    }, { signal });
    video.addEventListener('ended', () => {
      if (!loadFailed && retryPosition === null && video.ended) finish();
    }, { signal });
    video.addEventListener('error', () => {
      if (videoRequested) offerRetry();
    }, { signal });
    const syncPausedPosition = () => {
      if (reading) {
        const place = getReadingPlace();
        const line = currentLetterLine();
        const previousLine = transcript.querySelector('p[aria-current]');
        if (line !== previousLine) {
          previousLine?.removeAttribute('aria-current');
          previousLine?.removeAttribute('tabindex');
          line?.setAttribute('aria-current', 'true');
          findLine.hidden = !line && !placeBeforeFind;
        }
        updateLetterReplay();
        restoreReadingPlace(place);
        showPausedReplay();
      } else if (pausedForResume && prompt.hidden) {
        showPausedReplay();
      }
    };
    const finishPositionRestore = () => {
      if (retryPosition === null) return;
      retryPosition = null;
      if (video.paused) return;
      if (video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) clearLoading();
      else {
        if (!buffering.hidden) bufferMessage.textContent = 'Loading video…';
        clearTimeout(timeout);
        timeout = undefined;
        armTimeout();
      }
    };
    video.addEventListener('loadedmetadata', () => {
      if (!loadFailed && retryPosition !== null && Number.isFinite(video.duration)) {
        seekTo(retryPosition);
        if (!seekInFlight) {
          finishPositionRestore();
          syncPausedPosition();
        }
      }
      updatePosition();
    }, { signal });
    video.addEventListener('durationchange', updatePosition, { signal });
    const finishSeek = () => {
      if (loadFailed || video.seeking) return;
      finishPositionRestore();
      seekInFlight = false;
      const target = pendingSeek;
      pendingSeek = null;
      if (target !== null) seekTo(target);
      updatePosition();
      if (!seekInFlight) syncPausedPosition();
    };
    video.addEventListener('seeked', finishSeek, { signal });
    const reachedSeekTarget = () => seekInFlight && !video.seeking
      && (retryPosition === null || Math.abs(video.currentTime - seekTarget(retryPosition)) <= 0.15);
    video.addEventListener('timeupdate', () => {
      // A paused video can report its new position without emitting seeked or playing.
      if (reachedSeekTarget() && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) finishSeek();
      else updatePosition();
    }, { signal });
    video.addEventListener('canplay', () => {
      // A paused retry can finish buffering without another position update.
      if (retryPosition !== null && reachedSeekTarget()
        && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) finishSeek();
    }, { signal });
    video.addEventListener('timeupdate', () => {
      const now = video.currentTime;
      if (lastTick !== null && !video.seeking && now > lastTick && now - lastTick < 1.5) letterPlayed += Math.max(0, Math.min(now, letterEnd) - lastTick);
      lastTick = video.seeking ? null : now;
    }, { signal });
    video.addEventListener('seeking', () => { lastTick = null; }, { signal });
    if (typeof video.requestVideoFrameCallback !== 'function') {
      video.addEventListener('timeupdate', checkReplayEnd, { signal });
    }
    video.addEventListener('waiting', armTimeout, { signal });
    video.addEventListener('playing', () => {
      if (pausedForResume || loadFailed) return;
      if (reachedSeekTarget() && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) finishSeek();
      if (retryPosition === null) clearLoading();
      prompt.hidden = true;
      toggle.hidden = false;
      toggle.textContent = 'Pause';
    }, { signal });
    video.addEventListener('pause', () => {
      if (pausedForResume || loadFailed || !video.paused || video.ended || video.currentTime === 0) return;
      pausePlayback();
    }, { signal });

    toggle.hidden = true;
    updateReadButton();
    dialog.focus({ preventScroll: true });
    const openingVolume = Math.max(0, Math.min(1, Number(volume)));
    video.volume = openingVolume;
    setMuted(openingVolume === 0);
    applyPlaybackSpeed();
    if (readFirst || (!replay && prefersReducedMotion())) {
      setCaptions(false);
      captions.hidden = true;
      if (video.hasAttribute('src')) {
        video.removeAttribute('src');
        video.load();
      }
      openTranscript();
    } else {
      requestVideo();
      updatePosition();
      if (document.hidden) pausePlayback();
      else start();
    }
    if (!replay && source === fullSource) prepareOpeningVoices();
    return true;
  };
})();
