package com.nickspeelman.noisegenerator;

import android.app.backup.*;
import android.os.ParcelFileDescriptor;
import java.io.*;
import java.util.*;

public class LibraryBackup extends BackupAgent {
  public void onBackup(
      ParcelFileDescriptor old, BackupDataOutput data, ParcelFileDescriptor next) {}

  public void onRestore(BackupDataInput data, int version, ParcelFileDescriptor next) {}

  public void onFullBackup(FullBackupDataOutput out) throws IOException {
    int[] p = Policy.get(this, true);
    boolean transfer =
        android.os.Build.VERSION.SDK_INT >= 28
            && (out.getTransportFlags() & FLAG_DEVICE_TO_DEVICE_TRANSFER) != 0;
    if (p[transfer ? 1 : 0] == 1)
      synchronized (Library.class) {
        File f = Library.file(this);
        if (f.exists()) fullBackupFile(f, out);
      }
  }

  public void onRestoreFile(
      ParcelFileDescriptor input, long size, File dest, int type, long mode, long mtime)
      throws IOException {
    if (!dest.getCanonicalFile().equals(Library.file(this).getCanonicalFile())
        || size < 0
        || size > Library.LIMIT
        || type != TYPE_FILE) return;
    File tmp = File.createTempFile("restore", ".json", getNoBackupFilesDir());
    try {
      super.onRestoreFile(input, size, tmp, type, mode, mtime);
      try (FileInputStream in = new FileInputStream(tmp)) {
        Library.save(
            this, Library.merge(Library.load(this), Library.parse(Library.read(in)), false));
      }
    } catch (Exception bad) {
      throw new IOException("Library restore rejected");
    } finally {
      tmp.delete();
    }
  }
}
