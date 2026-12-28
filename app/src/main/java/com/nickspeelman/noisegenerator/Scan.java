package com.nickspeelman.noisegenerator;

import android.app.Activity;
import android.content.Intent;
import android.hardware.Camera;
import android.os.Bundle;
import android.view.*;
import com.google.zxing.*;
import com.google.zxing.common.HybridBinarizer;
import com.google.zxing.qrcode.QRCodeReader;

@SuppressWarnings("deprecation")
public class Scan extends Activity implements SurfaceHolder.Callback {
  Camera camera;
  SurfaceView preview;

  public void onCreate(Bundle state) {
    super.onCreate(state);
    if (checkSelfPermission(android.Manifest.permission.CAMERA)
        != android.content.pm.PackageManager.PERMISSION_GRANTED)
      requestPermissions(new String[] {android.Manifest.permission.CAMERA}, 1);
    else preview();
  }

  public void onRequestPermissionsResult(int id, String[] permissions, int[] results) {
    super.onRequestPermissionsResult(id, permissions, results);
    if (results.length > 0 && results[0] == 0) preview();
    else finish();
  }

  void preview() {
    preview = new SurfaceView(this);
    preview.getHolder().addCallback(this);
    setContentView(preview);
  }

  public void surfaceCreated(SurfaceHolder h) {
    try {
      camera = Camera.open();
      camera.setDisplayOrientation(90);
      camera.setPreviewDisplay(h);
      Camera.Parameters p = camera.getParameters();
      if (p.getSupportedFocusModes().contains("continuous-picture"))
        p.setFocusMode("continuous-picture");
      camera.setParameters(p);
      Camera.Size s = p.getPreviewSize();
      camera.setPreviewCallback(
          (bytes, c) -> {
            if (camera == null || bytes == null) return;
            try {
              PlanarYUVLuminanceSource source =
                  new PlanarYUVLuminanceSource(
                      bytes, s.width, s.height, 0, 0, s.width, s.height, false);
              Result r = new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(source)));
              setResult(RESULT_OK, new Intent().putExtra("raw", r.getText()));
              finish();
            } catch (ReaderException ignored) {
            }
          });
      camera.startPreview();
    } catch (Exception unavailable) {
      android.widget.Toast.makeText(
              this, "Camera unavailable. Paste a code instead.", android.widget.Toast.LENGTH_LONG)
          .show();
      finish();
    }
  }

  public void surfaceChanged(SurfaceHolder h, int f, int w, int height) {}

  public void surfaceDestroyed(SurfaceHolder h) {
    release();
  }

  void release() {
    if (camera != null) {
      camera.setPreviewCallback(null);
      camera.release();
      camera = null;
    }
  }

  protected void onPause() {
    release();
    super.onPause();
  }

  protected void onResume() {
    super.onResume();
    if (camera == null && preview != null && preview.getHolder().getSurface().isValid())
      surfaceCreated(preview.getHolder());
  }
}
