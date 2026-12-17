import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import '../models/user_model.dart';

class AdminService {
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final FirebaseStorage _storage = FirebaseStorage.instance;

  // returns totalNotes, totalStudents, totalDownloads, totalClasses
  Future<Map<String, int>> getDashboardStats() async {
    try {
      final notesSnapshot = await _db.collection('notes').get();
      final usersSnapshot = await _db.collection('users').get();
      final classesSnapshot = await _db.collection('classes').get();

      int totalNotes = notesSnapshot.docs.length;
      int totalStudents = usersSnapshot.docs.length;
      int totalClasses = classesSnapshot.docs.length;
      int totalDownloads = 0;

      for (var doc in notesSnapshot.docs) {
        final data = doc.data();
        totalDownloads += (data['downloads'] as num?)?.toInt() ?? 0;
      }

      return {
        'totalNotes': totalNotes,
        'totalStudents': totalStudents,
        'totalDownloads': totalDownloads,
        'totalClasses': totalClasses,
      };
    } catch (e) {
      rethrow;
    }
  }

  // delete Firestore doc + Storage file
  Future<void> deleteNote(String noteId, String? fileURL) async {
    try {
      // 1. Fetch note to find uploaderUID and fileURL if not provided
      final doc = await _db.collection('notes').doc(noteId).get();
      if (!doc.exists) return;
      final data = doc.data() ?? {};
      final uploaderUID = data['uploaderUID'] as String?;
      final actualFileURL = fileURL ?? data['fileURL'] as String?;

      // 2. Delete Firestore document
      await _db.collection('notes').doc(noteId).delete();

      // 3. Decrement user's upload counter
      if (uploaderUID != null && uploaderUID.isNotEmpty) {
        await _db.collection('users').doc(uploaderUID).update({
          'totalUploads': FieldValue.increment(-1),
        }).catchError((_) {});
      }

      // 4. Delete Storage file
      if (actualFileURL != null && actualFileURL.isNotEmpty) {
        try {
          final storageRef = _storage.refFromURL(actualFileURL);
          await storageRef.delete();
        } catch (e) {
          // If already deleted or ref fails, ignore so it doesn't block
        }
      }
    } catch (e) {
      rethrow;
    }
  }

  // Stream of all users
  Stream<List<UserModel>> getAllUsers() {
    return _db
        .collection('users')
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((snapshot) {
      return snapshot.docs.map((doc) => UserModel.fromFirestore(doc)).toList();
    });
  }

  // Add class
  Future<void> addClass(String name) async {
    try {
      await _db.collection('classes').add({
        'name': name,
        'createdAt': FieldValue.serverTimestamp(),
      });
    } catch (e) {
      rethrow;
    }
  }

  // Add subject
  Future<void> addSubject(String name, String classId) async {
    try {
      await _db.collection('subjects').add({
        'name': name,
        'classId': classId,
        'createdAt': FieldValue.serverTimestamp(),
      });
    } catch (e) {
      rethrow;
    }
  }

  // Delete class
  Future<void> deleteClass(String classId) async {
    try {
      await _db.collection('classes').doc(classId).delete();
      
      // Optionally clean up subjects belonging to this class
      final subjectsSnapshot = await _db
          .collection('subjects')
          .where('classId', isEqualTo: classId)
          .get();
      for (var doc in subjectsSnapshot.docs) {
        await doc.reference.delete();
      }
    } catch (e) {
      rethrow;
    }
  }
}
