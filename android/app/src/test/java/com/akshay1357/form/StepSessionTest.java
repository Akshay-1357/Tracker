package com.akshay1357.form;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class StepSessionTest {
    @Test
    public void pausedAndDelayedEventsDoNotCountAfterResume() {
        StepSession session = new StepSession();
        session.begin(100);
        assertTrue(session.accept(110));

        session.pause();
        assertEquals(StepSession.State.PAUSED, session.state());
        assertFalse(session.accept(120));

        session.begin(200);
        assertFalse(session.accept(150));
        assertFalse(session.accept(200));
        assertTrue(session.accept(210));
        assertFalse(session.accept(210));
        assertFalse(session.accept(205));

        session.stop();
        assertEquals(StepSession.State.IDLE, session.state());
        assertFalse(session.accept(220));
    }
}
