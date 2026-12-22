package com.moduseries.frenzel;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import androidx.core.app.NotificationCompat;

/**
 * Foreground service that keeps the process and CPU awake while a breath session is guided with the screen off.
 * It plays nothing itself; SessionGuideCore schedules and plays the cues. Type "mediaPlayback" because the guide
 * plays audio cues for the whole session (Android 14+ requires a declared type).
 */
public class SessionGuideService extends Service {
    static final String CHANNEL = "session-guide";
    static final int NOTIFICATION_ID = 4107;
    private static final long WAKE_LOCK_MAX_MS = 3 * 60 * 60 * 1000L; // safety net if stop is never called
    private PowerManager.WakeLock wakeLock;

    static void start(Context context, String title) {
        Intent intent = new Intent(context, SessionGuideService.class).putExtra("title", title);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) context.startForegroundService(intent);
        else context.startService(intent);
    }

    static void stop(Context context) {
        context.stopService(new Intent(context, SessionGuideService.class));
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String title = intent != null && intent.getStringExtra("title") != null ? intent.getStringExtra("title") : "안내 중";
        NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(CHANNEL, "훈련 안내", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("훈련 중 화면을 꺼도 안내가 이어지는 동안 표시돼요");
            ch.setSound(null, null);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(this, MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(this, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        Notification n = new NotificationCompat.Builder(this, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_guide)
            .setContentTitle(title)
            .setContentText("앱을 열어 멈추거나 그만할 수 있어요")
            .setContentIntent(pi)
            .setOngoing(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) startForeground(NOTIFICATION_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
        else startForeground(NOTIFICATION_ID, n);
        if (wakeLock == null) {
            PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
            wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "frenzel:session-guide");
            wakeLock.setReferenceCounted(false);
            wakeLock.acquire(WAKE_LOCK_MAX_MS);
        }
        return START_NOT_STICKY; // never restart a session on its own after the process died
    }

    @Override
    public void onDestroy() {
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        wakeLock = null;
        super.onDestroy();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        // The user swiped the app away. If they were holding, say "breathe" first, then end the guide.
        SessionGuideCore.get(this).closeTask();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
