package com.moduseries.frenzel;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.res.AssetFileDescriptor;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import java.util.ArrayList;
import java.util.List;

/**
 * Plays the cue schedule computed by the JS engine (src/domain/breathEngine.js) at the wall-clock times it was given,
 * and applies the safety rule on interruptions: if the user is in a hold (the next pending "breathe" comes before the
 * next "hold-start"), say "breathe" at once; then drop the remaining cues and report the interruption to JS.
 * All state is touched on the main looper.
 */
final class SessionGuideCore {
    interface Listener { void onInterruption(String reason, long at, boolean breathePlayed); }

    static final class Cue {
        final long at; final String cue; final String file; final String fallback; final long[] vibrate;
        Cue(long at, String cue, String file, String fallback, long[] vibrate) {
            this.at = at; this.cue = cue; this.file = file; this.fallback = fallback; this.vibrate = vibrate;
        }
    }

    static final class Interruption {
        final String reason; final long at; final boolean breathePlayed;
        Interruption(String reason, long at, boolean breathePlayed) { this.reason = reason; this.at = at; this.breathePlayed = breathePlayed; }
    }

    private static final long STALE_MS = 1500;
    private static final long CALL_POLL_MS = 1000;
    private static SessionGuideCore instance;

    private final Context context;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final AudioManager audio;
    private final Object cueToken = new Object();
    private final List<Cue> pending = new ArrayList<>();
    private final List<MediaPlayer> playing = new ArrayList<>();
    private final List<Interruption> interruptions = new ArrayList<>();
    private MediaPlayer ambient;
    private Listener listener;
    private boolean running = false;
    private boolean background = false;
    private boolean noisyRegistered = false;

    static synchronized SessionGuideCore get(Context context) {
        if (instance == null) instance = new SessionGuideCore(context.getApplicationContext());
        return instance;
    }

    private SessionGuideCore(Context context) {
        this.context = context;
        this.audio = (AudioManager) context.getSystemService(Context.AUDIO_SERVICE);
    }

    void setListener(Listener l) { listener = l; }

    // ---- session ---------------------------------------------------------------------------------------------
    void start(List<Cue> cues, String ambientFile, boolean keepGoingInBackground, String title) {
        stop();
        running = true;
        background = keepGoingInBackground;
        interruptions.clear();
        if (background) SessionGuideService.start(context, title);
        if (ambientFile != null) startAmbient(ambientFile);
        context.registerReceiver(noisy, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
        noisyRegistered = true;
        handler.postDelayed(callPoll, CALL_POLL_MS);
        update(cues);
    }

    void update(List<Cue> cues) {
        handler.removeCallbacksAndMessages(cueToken);
        pending.clear();
        if (!running) return;
        long now = System.currentTimeMillis();
        for (Cue c : cues) {
            if (c.at < now - STALE_MS) continue;
            pending.add(c);
            handler.postAtTime(() -> fire(c), cueToken, android.os.SystemClock.uptimeMillis() + Math.max(0, c.at - now));
        }
    }

    void stop() {
        handler.removeCallbacksAndMessages(cueToken);
        handler.removeCallbacks(callPoll);
        pending.clear();
        running = false;
        if (noisyRegistered) {
            try { context.unregisterReceiver(noisy); } catch (IllegalArgumentException ignored) {}
            noisyRegistered = false;
        }
        if (ambient != null) { ambient.release(); ambient = null; }
        if (background) SessionGuideService.stop(context);
        background = false;
    }

    /** The task was swiped away: keep the safety cue, then end after it has had time to play. */
    void closeTask() {
        if (running) interrupt("closed");
        handler.postDelayed(this::stop, 2500);
    }

    // ---- cues ------------------------------------------------------------------------------------------------
    private void fire(Cue c) {
        pending.remove(c);
        play(c);
    }

    void play(Cue c) {
        String file = exists(c.file) ? c.file : (exists(c.fallback) ? c.fallback : null);
        if (file != null) playFile(file, false);
        if (c.vibrate != null && c.vibrate.length > 0) vibrate(c.vibrate);
    }

    private boolean exists(String file) {
        if (file == null) return false;
        try (AssetFileDescriptor fd = context.getAssets().openFd("public/" + file)) { return true; }
        catch (Exception e) { return false; }
    }

    private AudioAttributes attributes() {
        // USAGE_MEDIA: plays in silent/vibrate ringer mode (it follows media volume), like timer and meditation apps.
        return new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();
    }

    private MediaPlayer playFile(String file, boolean loop) {
        MediaPlayer mp = new MediaPlayer();
        try (AssetFileDescriptor fd = context.getAssets().openFd("public/" + file)) {
            mp.setAudioAttributes(attributes());
            mp.setDataSource(fd.getFileDescriptor(), fd.getStartOffset(), fd.getLength());
            mp.setLooping(loop);
            mp.prepare();
        } catch (Exception e) {
            mp.release();
            return null;
        }
        if (loop) { mp.setVolume(0.5f, 0.5f); mp.start(); return mp; }
        Object focus = duck();
        playing.add(mp);
        mp.setOnCompletionListener(p -> { playing.remove(p); p.release(); unduck(focus); });
        mp.start();
        return mp;
    }

    private void startAmbient(String file) {
        ambient = playFile(file, true);
    }

    // Other apps' music keeps playing; it is only lowered while a cue speaks.
    private Object duck() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            AudioFocusRequest req = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attributes()).setOnAudioFocusChangeListener(f -> {}).build();
            audio.requestAudioFocus(req);
            return req;
        }
        audio.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
        return null;
    }

    private void unduck(Object focus) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && focus instanceof AudioFocusRequest) audio.abandonAudioFocusRequest((AudioFocusRequest) focus);
        else audio.abandonAudioFocus(null);
    }

    private void vibrate(long[] pattern) {
        long[] waveform = new long[pattern.length + 1];
        waveform[0] = 0;
        System.arraycopy(pattern, 0, waveform, 1, pattern.length);
        Vibrator v;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) v = ((VibratorManager) context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE)).getDefaultVibrator();
        else v = (Vibrator) context.getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) v.vibrate(VibrationEffect.createWaveform(waveform, -1));
        else v.vibrate(waveform, -1);
    }

    // ---- interruptions ---------------------------------------------------------------------------------------
    /** In a hold when the next pending "breathe" comes before the next "hold-start" (same rule as guideCues.js). */
    private Cue pendingBreatheIfHolding() {
        for (Cue c : pending) {
            if ("hold-start".equals(c.cue)) return null;
            if ("breathe".equals(c.cue)) return c;
        }
        return null;
    }

    void interrupt(String reason) {
        if (!running || pending.isEmpty()) return; // paused already, or nothing left to guide
        Cue breathe = pendingBreatheIfHolding();
        handler.removeCallbacksAndMessages(cueToken);
        pending.clear();
        long now = System.currentTimeMillis();
        if (breathe != null) play(breathe);
        interruptions.add(new Interruption(reason, now, breathe != null));
        if (listener != null) listener.onInterruption(reason, now, breathe != null);
    }

    private final BroadcastReceiver noisy = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            if (AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(i.getAction())) handler.post(() -> interrupt("earphones"));
        }
    };

    // A ringing or active call shows in the audio mode; this needs no phone permission.
    private final Runnable callPoll = new Runnable() {
        @Override public void run() {
            if (!running) return;
            int mode = audio.getMode();
            if (mode == AudioManager.MODE_RINGTONE || mode == AudioManager.MODE_IN_CALL || mode == AudioManager.MODE_IN_COMMUNICATION) interrupt("call");
            handler.postDelayed(this, CALL_POLL_MS);
        }
    };

    // ---- state for JS ----------------------------------------------------------------------------------------
    boolean isRunning() { return running; }
    List<Interruption> interruptions() { return new ArrayList<>(interruptions); }
}
