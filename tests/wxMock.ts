export interface MockInnerAudioContext {
  src: string;
  currentTime: number;
  duration: number;
  play: jest.Mock;
  pause: jest.Mock;
  stop: jest.Mock;
  seek: jest.Mock;
  destroy: jest.Mock;
  onCanplay: jest.Mock;
  onPlay: jest.Mock;
  onPause: jest.Mock;
  onStop: jest.Mock;
  onEnded: jest.Mock;
  onTimeUpdate: jest.Mock;
  onError: jest.Mock;
  _emit: (event: string) => void;
}

export function createMockInnerAudio(): MockInnerAudioContext {
  const listeners: Record<string, Array<() => void>> = {};
  const register = (event: string) =>
    jest.fn((cb: () => void) => {
      listeners[event] = listeners[event] || [];
      listeners[event].push(cb);
    });

  const ctx: MockInnerAudioContext = {
    src: '',
    currentTime: 0,
    duration: 104,
    play: jest.fn(() => ctx._emit('play')),
    pause: jest.fn(() => ctx._emit('pause')),
    stop: jest.fn(() => ctx._emit('stop')),
    seek: jest.fn((pos: number) => {
      ctx.currentTime = pos;
    }),
    destroy: jest.fn(),
    onCanplay: register('canplay'),
    onPlay: register('play'),
    onPause: register('pause'),
    onStop: register('stop'),
    onEnded: register('ended'),
    onTimeUpdate: register('timeUpdate'),
    onError: register('error'),
    _emit(event: string) {
      (listeners[event] || []).forEach((fn) => fn());
    }
  };
  return ctx;
}

export function installWxMock() {
  const audioInstances: MockInnerAudioContext[] = [];
  const wxMock = {
    createInnerAudioContext: jest.fn(() => {
      const ctx = createMockInnerAudio();
      audioInstances.push(ctx);
      return ctx;
    }),
    getBackgroundAudioManager: jest.fn(() => {
      throw new Error('GLOBAL_PLAYER_MUST_NOT_BE_CALLED');
    }),
    showToast: jest.fn(),
    pageScrollTo: jest.fn(),
    request: jest.fn()
  };

  (globalThis as unknown as { wx: typeof wxMock }).wx = wxMock;
  return { wxMock, audioInstances };
}
