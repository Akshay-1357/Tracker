package com.akshay1357.form;

final class StepSession {
    enum State { IDLE, TRACKING, PAUSED }

    private State state = State.IDLE;
    private long lastAcceptedNanos;

    State state() {
        return state;
    }

    void begin(long nowNanos) {
        lastAcceptedNanos = nowNanos;
        state = State.TRACKING;
    }

    void pause() {
        if (state == State.TRACKING) state = State.PAUSED;
    }

    void stop() {
        state = State.IDLE;
    }

    boolean accept(long timestampNanos) {
        if (state != State.TRACKING || timestampNanos <= lastAcceptedNanos) return false;
        lastAcceptedNanos = timestampNanos;
        return true;
    }
}
