package com.akshay1357.form;

import android.Manifest;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.Map;
import java.util.UUID;

@CapacitorPlugin(name = "FormSteps", permissions = {
    @Permission(alias = "activity", strings = {Manifest.permission.ACTIVITY_RECOGNITION}),
    @Permission(alias = "notifications", strings = {Manifest.permission.POST_NOTIFICATIONS})
})
public class FormStepsPlugin extends Plugin {
    @PluginMethod
    public void getSnapshot(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            SharedPreferences totals = StepTrackingService.totals(getContext());
            String source = totals.getString("source", null);
            if (source == null) {
                source = UUID.randomUUID().toString();
                totals.edit().putString("source", source).apply();
            }
            JSObject counts = new JSObject();
            for (Map.Entry<String, ?> entry : totals.getAll().entrySet()) {
                if (entry.getKey().startsWith(StepTrackingService.DAY_PREFIX) && entry.getValue() instanceof Long) {
                    counts.put(entry.getKey().substring(StepTrackingService.DAY_PREFIX.length()), entry.getValue());
                }
            }
            JSObject snapshot = new JSObject();
            snapshot.put("source", source);
            snapshot.put("counts", counts);
            snapshot.put("available", StepTrackingService.detector(getContext()) != null);
            snapshot.put("permission", StepTrackingService.hasActivityPermission(getContext()));
            snapshot.put("state", StepTrackingService.state(getContext()));
            snapshot.put("error", StepTrackingService.error());
            call.resolve(snapshot);
        });
    }

    @PluginMethod
    public void setup(PluginCall call) {
        configurePermissions(call, false);
    }

    @PluginMethod
    public void allowActivity(PluginCall call) {
        configurePermissions(call, true);
    }

    private void configurePermissions(PluginCall call, boolean requestedByUser) {
        getActivity().runOnUiThread(() -> {
            if (StepTrackingService.detector(getContext()) == null) {
                call.resolve();
            } else if (!StepTrackingService.hasActivityPermission(getContext())) {
                SharedPreferences settings = StepTrackingService.settings(getContext());
                if (requestedByUser || !settings.getBoolean("activityPrompted", false)) {
                    settings.edit().putBoolean("activityPrompted", true).apply();
                    requestPermissionForAlias("activity", call, "activityResult");
                } else {
                    call.resolve();
                }
            } else {
                enableTracking(call);
            }
        });
    }

    @PermissionCallback
    private void activityResult(PluginCall call) {
        if (!StepTrackingService.hasActivityPermission(getContext())) {
            call.reject("Allow Physical activity in Android settings to use automatic tracking.");
            return;
        }
        enableTracking(call);
    }

    private void enableTracking(PluginCall call) {
        StepTrackingService.startAutomatically(getContext());
        SharedPreferences settings = StepTrackingService.settings(getContext());
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notifications") == PermissionState.PROMPT
                && !settings.getBoolean("notificationsPrompted", false)) {
            settings.edit().putBoolean("notificationsPrompted", true).apply();
            requestPermissionForAlias("notifications", call, "notificationResult");
        } else {
            call.resolve();
        }
    }

    @PermissionCallback
    private void notificationResult(PluginCall call) {
        call.resolve();
    }

    @PluginMethod
    public void pause(PluginCall call) {
        send(call, StepTrackingService.PAUSE, false);
    }

    @PluginMethod
    public void resume(PluginCall call) {
        send(call, StepTrackingService.RESUME, true);
    }

    private void send(PluginCall call, String action, boolean foreground) {
        getActivity().runOnUiThread(() -> {
            try {
                Intent intent = new Intent(getContext(), StepTrackingService.class).setAction(action);
                if (foreground) ContextCompat.startForegroundService(getContext(), intent);
                else getContext().startService(intent);
                call.resolve();
            } catch (RuntimeException exception) {
                call.reject("Android could not change step tracking. Open FORM and try again.", exception);
            }
        });
    }
}
