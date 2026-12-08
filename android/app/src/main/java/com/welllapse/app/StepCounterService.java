package com.welllapse.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;

import java.util.Locale;

import androidx.annotation.Nullable;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;

public class StepCounterService extends Service implements SensorEventListener {

    public static final String ACTION_START = "com.welllapse.app.STEP_START";
    public static final String ACTION_PAUSE = "com.welllapse.app.STEP_PAUSE";
    public static final String ACTION_RESET = "com.welllapse.app.STEP_RESET";

    public static final String PREFS_NAME = "welllapse_steps";
    public static final String KEY_RUNNING = "running";
    public static final String KEY_STEPS = "session_steps";
    public static final String KEY_LAST_HW = "last_hw_steps";
    public static final String KEY_STARTED_AT = "started_at_ms";

    private static final String CHANNEL_ID = "welllapse_steps_channel";
    private static final int NOTIF_ID = 4108;

    private SensorManager sensorManager;
    private Sensor stepSensor;
    private boolean usingCumulativeCounter = true;
    private int lastNotifiedSteps = -1;

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
        sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
        if (sensorManager != null) {
            stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER);
            if (stepSensor != null) {
                usingCumulativeCounter = true;
            } else {
                stepSensor = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_DETECTOR);
                usingCumulativeCounter = false;
            }
        }
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);

        if (ACTION_RESET.equals(action)) {
            prefs.edit()
                    .putBoolean(KEY_RUNNING, false)
                    .putInt(KEY_STEPS, 0)
                    .putFloat(KEY_LAST_HW, -1f)
                    .putLong(KEY_STARTED_AT, 0L)
                    .apply();
            unregisterSensor();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        if (ACTION_PAUSE.equals(action)) {
            prefs.edit()
                    .putBoolean(KEY_RUNNING, false)
                    .putFloat(KEY_LAST_HW, -1f)
                    .apply();
            unregisterSensor();
            stopForegroundCompat();
            stopSelf();
            return START_NOT_STICKY;
        }

        // ACTION_START or sticky restart
        long startedAt = prefs.getLong(KEY_STARTED_AT, 0L);
        if (startedAt <= 0L) {
            startedAt = System.currentTimeMillis();
        }
        prefs.edit()
                .putBoolean(KEY_RUNNING, true)
                .putFloat(KEY_LAST_HW, -1f)
                .putLong(KEY_STARTED_AT, startedAt)
                .apply();

        int currentSteps = prefs.getInt(KEY_STEPS, 0);
        startForegroundCompat(buildNotification(currentSteps));
        registerSensor();
        return START_STICKY;
    }

    private void registerSensor() {
        if (sensorManager != null && stepSensor != null) {
            sensorManager.unregisterListener(this);
            sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_NORMAL);
        }
    }

    private void unregisterSensor() {
        if (sensorManager != null) {
            sensorManager.unregisterListener(this);
        }
    }

    @Override
    public void onSensorChanged(SensorEvent event) {
        if (event == null || event.values == null || event.values.length == 0) return;

        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (!prefs.getBoolean(KEY_RUNNING, false)) return;

        int sessionSteps = prefs.getInt(KEY_STEPS, 0);

        if (usingCumulativeCounter) {
            float rawTotal = event.values[0];
            float lastHw = prefs.getFloat(KEY_LAST_HW, -1f);
            if (lastHw < 0f) {
                prefs.edit().putFloat(KEY_LAST_HW, rawTotal).apply();
                return;
            }
            if (rawTotal < lastHw) {
                // Device rebooted; rebase cleanly
                prefs.edit().putFloat(KEY_LAST_HW, rawTotal).apply();
                return;
            }
            int delta = Math.round(rawTotal - lastHw);
            if (delta <= 0) return;
            sessionSteps += delta;
            prefs.edit()
                    .putFloat(KEY_LAST_HW, rawTotal)
                    .putInt(KEY_STEPS, sessionSteps)
                    .apply();
        } else {
            sessionSteps += 1;
            prefs.edit().putInt(KEY_STEPS, sessionSteps).apply();
        }

        if (Math.abs(sessionSteps - lastNotifiedSteps) >= 10) {
            lastNotifiedSteps = sessionSteps;
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null) {
                nm.notify(NOTIF_ID, buildNotification(sessionSteps));
            }
        }
    }

    @Override
    public void onAccuracyChanged(Sensor sensor, int accuracy) {
        // Not needed
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm != null && nm.getNotificationChannel(CHANNEL_ID) == null) {
                NotificationChannel ch = new NotificationChannel(
                        CHANNEL_ID,
                        "Welllapse Background Step Counter",
                        NotificationManager.IMPORTANCE_LOW
                );
                ch.setDescription("Keeps counting steps when screen is locked or using music apps");
                ch.setShowBadge(false);
                nm.createNotificationChannel(ch);
            }
        }
    }

    private Notification buildNotification(int steps) {
        Intent launch = new Intent(this, MainActivity.class);
        launch.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
                this,
                0,
                launch,
                Build.VERSION.SDK_INT >= Build.VERSION_CODES.M
                        ? PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT
                        : PendingIntent.FLAG_UPDATE_CURRENT
        );

        return new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("Welllapse · Counting steps")
                .setContentText(String.format(Locale.US, "%,d steps · Active with screen off & other apps", steps))
                .setSmallIcon(R.mipmap.ic_launcher)
                .setOngoing(true)
                .setOnlyAlertOnce(true)
                .setContentIntent(pi)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .build();
    }

    private void startForegroundCompat(Notification notif) {
        if (Build.VERSION.SDK_INT >= 34) {
            ServiceCompat.startForeground(this, NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH);
        } else {
            startForeground(NOTIF_ID, notif);
        }
    }

    private void stopForegroundCompat() {
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE);
    }

    @Override
    public void onDestroy() {
        unregisterSensor();
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
