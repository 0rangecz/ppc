package cz.orange.necum;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.widget.Button;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.contract.ActivityResultContracts;
import androidx.appcompat.app.AppCompatActivity;
import androidx.core.content.ContextCompat;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;

import java.util.concurrent.TimeUnit;

public class MainActivity extends AppCompatActivity {

    static final String CHANNEL_ID = "necum_channel";
    static final String WORK_NAME = "hourly_necum";

    private ActivityResultLauncher<String> requestPermissionLauncher;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        setContentView(R.layout.activity_main);

        createNotificationChannel();

        requestPermissionLauncher = registerForActivityResult(
                new ActivityResultContracts.RequestPermission(),
                granted -> {
                    if (granted) {
                        scheduleHourlyNotifications();
                        updateStatus(true);
                    } else {
                        Toast.makeText(this,
                                "Bez povolení notifikací aplikace nebude fungovat.",
                                Toast.LENGTH_LONG).show();
                        updateStatus(false);
                    }
                }
        );

        Button btnStart = findViewById(R.id.btnStart);
        Button btnStop = findViewById(R.id.btnStop);

        btnStart.setOnClickListener(v -> requestNotificationPermissionAndStart());
        btnStop.setOnClickListener(v -> {
            WorkManager.getInstance(this).cancelUniqueWork(WORK_NAME);
            updateStatus(false);
            Toast.makeText(this, "Notifikace zastaveny.", Toast.LENGTH_SHORT).show();
        });

        // Auto-start if permission already granted
        if (hasNotificationPermission()) {
            scheduleHourlyNotifications();
            updateStatus(true);
        } else {
            updateStatus(false);
        }
    }

    private void requestNotificationPermissionAndStart() {
        if (hasNotificationPermission()) {
            scheduleHourlyNotifications();
            updateStatus(true);
            Toast.makeText(this, "Hodinové notifikace jsou zapnuty.", Toast.LENGTH_SHORT).show();
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            requestPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS);
        } else {
            scheduleHourlyNotifications();
            updateStatus(true);
        }
    }

    private boolean hasNotificationPermission() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            return ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                    == PackageManager.PERMISSION_GRANTED;
        }
        return true;
    }

    private void scheduleHourlyNotifications() {
        PeriodicWorkRequest workRequest = new PeriodicWorkRequest.Builder(
                NecumWorker.class, 1, TimeUnit.HOURS)
                .build();

        WorkManager.getInstance(this).enqueueUniquePeriodicWork(
                WORK_NAME,
                ExistingPeriodicWorkPolicy.KEEP,
                workRequest
        );
    }

    private void createNotificationChannel() {
        NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Necum upozornění",
                NotificationManager.IMPORTANCE_DEFAULT
        );
        channel.setDescription("Hodinová upozornění necum");

        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.createNotificationChannel(channel);
    }

    private void updateStatus(boolean active) {
        TextView tvStatus = findViewById(R.id.tvStatus);
        if (active) {
            tvStatus.setText("Stav: Aktivní – notifikace se posílají každou hodinu");
        } else {
            tvStatus.setText("Stav: Neaktivní");
        }
    }
}
