package com.akshay1357.form;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;
import android.os.SystemClock;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.TimeZone;
import java.util.concurrent.TimeUnit;

public class StepTrackingService extends Service implements SensorEventListener {
    private static final String START = "com.akshay1357.form.steps.START";
    static final String PAUSE = "com.akshay1357.form.steps.PAUSE";
    static final String RESUME = "com.akshay1357.form.steps.RESUME";
    static final String DAY_PREFIX = "day:";
    private static final String PAUSED = "paused";
    private static final String CHANNEL = "form_steps";
    private static final int NOTIFICATION_ID = 1;

    // The service and plugin access this state on Android's main thread.
    private static StepTrackingService activeService;
    private static String lastError;

    private final StepSession session = new StepSession();
    private final SimpleDateFormat localDate = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT);
    private SensorManager sensors;
    private SharedPreferences totals;

    static SharedPreferences totals(Context context) {
        return context.getSharedPreferences("form_step_totals", Context.MODE_PRIVATE);
    }

    static SharedPreferences settings(Context context) {
        return context.getSharedPreferences("form_step_settings", Context.MODE_PRIVATE);
    }

    static Sensor detector(Context context) {
        SensorManager manager = context.getSystemService(SensorManager.class);
        if (manager == null) return null;
        Sensor wakeUpDetector = manager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR, true);
        return wakeUpDetector != null ? wakeUpDetector : manager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
    }

    static boolean hasActivityPermission(Context context) {
        return Build.VERSION.SDK_INT < 29 || ContextCompat.checkSelfPermission(context,
            Manifest.permission.ACTIVITY_RECOGNITION) == PackageManager.PERMISSION_GRANTED;
    }

    static String state(Context context) {
        if (settings(context).getBoolean(PAUSED, false)) return "paused";
        return activeService != null && activeService.session.state() == StepSession.State.TRACKING
            ? "tracking" : "idle";
    }

    static void startAutomatically(Context context) {
        if (!"idle".equals(state(context)) || !hasActivityPermission(context) || detector(context) == null) return;
        try {
            Intent intent = new Intent(context, StepTrackingService.class).setAction(START);
            ContextCompat.startForegroundService(context, intent);
            lastError = null;
        } catch (IllegalStateException | SecurityException exception) {
            lastError = "Android could not start automatic tracking. Reopen FORM to retry.";
        }
    }

    static String error() {
        return lastError;
    }

    @Override
    public void onCreate() {
        super.onCreate();
        sensors = getSystemService(SensorManager.class);
        totals = totals(this);
        activeService = this;
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent == null ? null : intent.getAction();
        SharedPreferences preferences = settings(this);
        Sensor detector = detector(this);
        lastError = null;
        if (detector == null || !hasActivityPermission(this)) {
            lastError = "Step sensor or activity permission unavailable.";
            finishTracking();
            return START_NOT_STICKY;
        }

        try {
            if (PAUSE.equals(action)) {
                session.pause();
                sensors.unregisterListener(this);
                if (!preferences.edit().putBoolean(PAUSED, true).commit()) {
                    lastError = "Android could not save the paused state.";
                }
                showForeground(true);
            } else if (preferences.getBoolean(PAUSED, false) && !RESUME.equals(action)) {
                showForeground(true);
            } else if (session.state() != StepSession.State.TRACKING) {
                showForeground(false);
                session.begin(SystemClock.elapsedRealtimeNanos());
                if (!sensors.registerListener(this, detector, SensorManager.SENSOR_DELAY_NORMAL, 0)) {
                    lastError = "Android could not register the step sensor.";
                    finishTracking();
                    return START_NOT_STICKY;
                }
                if (RESUME.equals(action) && !preferences.edit().putBoolean(PAUSED, false).commit()) {
                    lastError = "Android could not save the tracking state.";
                }
            }
            return START_STICKY;
        } catch (RuntimeException exception) {
            lastError = "Android could not update step tracking.";
            finishTracking();
            return START_NOT_STICKY;
        }
    }

    private void showForeground(boolean paused) {
        createChannel();
        int serviceType = Build.VERSION.SDK_INT >= 34 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH : 0;
        ServiceCompat.startForeground(this, NOTIFICATION_ID, notification(paused), serviceType);
    }

    private void finishTracking() {
        session.stop();
        if (sensors != null) sensors.unregisterListener(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (!session.accept(event.timestamp)) return;
        long ageMillis = TimeUnit.NANOSECONDS.toMillis(SystemClock.elapsedRealtimeNanos() - event.timestamp);
        localDate.setTimeZone(TimeZone.getDefault());
        String key = DAY_PREFIX + localDate.format(new Date(System.currentTimeMillis() - Math.max(0, ageMillis)));
        totals.edit().putLong(key, totals.getLong(key, 0) + 1).apply();
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {}

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        session.stop();
        if (sensors != null) sensors.unregisterListener(this);
        if (activeService == this) activeService = null;
        super.onDestroy();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(CHANNEL, getString(R.string.step_channel),
                NotificationManager.IMPORTANCE_LOW);
            getSystemService(NotificationManager.class).createNotificationChannel(channel);
        }
    }

    private Notification notification(boolean paused) {
        PendingIntent open = PendingIntent.getActivity(this, 0, new Intent(this, MainActivity.class),
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_step_tracking)
            .setContentTitle(getString(R.string.step_channel))
            .setContentText(getString(paused ? R.string.step_paused : R.string.step_tracking))
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
            .addAction(0, getString(paused ? R.string.step_resume : R.string.step_pause), serviceAction(paused ? RESUME : PAUSE))
            .build();
    }

    private PendingIntent serviceAction(String action) {
        Intent intent = new Intent(this, StepTrackingService.class).setAction(action);
        return PendingIntent.getService(this, 0, intent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
}
