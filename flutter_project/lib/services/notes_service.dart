import 'dart:typed_data';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import 'package:flutter/foundation.dart';
import '../models/note_model.dart';

class NotesService {
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final FirebaseStorage _storage = FirebaseStorage.instance;

  // Stream of all notes
  Stream<List<NoteModel>> getAllNotes() {
    return _db
        .collection('notes')
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((snapshot) {
      return snapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();
    });
  }

  // Stream of notes filtered by classId
  Stream<List<NoteModel>> getNotesByClass(String classId) {
    return _db
        .collection('notes')
        .where('classId', isEqualTo: classId)
        .orderBy('createdAt', descending: true)
        .snapshots()
        .map((snapshot) {
      return snapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();
    });
  }

  // Search notes by checking title, subject, or description
  Future<List<NoteModel>> searchNotes(String query) async {
    if (query.isEmpty) {
      final snapshot = await _db
          .collection('notes')
          .orderBy('createdAt', descending: true)
          .get();
      return snapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();
    }

    final lowercaseQuery = query.toLowerCase();
    final snapshot = await _db
        .collection('notes')
        .orderBy('createdAt', descending: true)
        .get();

    return snapshot.docs
        .map((doc) => NoteModel.fromFirestore(doc))
        .where((note) {
      return note.title.toLowerCase().contains(lowercaseQuery) ||
          note.subjectName.toLowerCase().contains(lowercaseQuery) ||
          note.description.toLowerCase().contains(lowercaseQuery) ||
          note.className.toLowerCase().contains(lowercaseQuery) ||
          note.uploaderName.toLowerCase().contains(lowercaseQuery);
    }).toList();
  }

  // Upload a note file to Storage and save metadata to Firestore
  Future<void> uploadNote({
    required String title,
    required String description,
    required String classId,
    required String className,
    required String subjectId,
    required String subjectName,
    required String fileType, // pdf, image, doc
    required String fileName,
    required Uint8List fileBytes,
    required String uploaderUID,
    required String uploaderName,
  }) async {
    try {
      // 1. Upload to Firebase Storage
      final String timestamp = DateTime.now().millisecondsSinceEpoch.toString();
      final String path = 'notes/$uploaderUID/${timestamp}_$fileName';
      final Reference ref = _storage.ref().child(path);

      String contentType = 'application/octet-stream';
      if (fileType == 'pdf') {
        contentType = 'application/pdf';
      } else if (fileType == 'image') {
        contentType = 'image/jpeg';
      } else if (fileType == 'doc') {
        contentType = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      }

      final UploadTask uploadTask = ref.putData(
        fileBytes,
        SettableMetadata(contentType: contentType),
      );

      final TaskSnapshot snapshot = await uploadTask;
      final String downloadURL = await snapshot.ref.getDownloadURL();

      // 2. Add document to Firestore /notes
      await _db.collection('notes').add({
        'title': title,
        'description': description,
        'classId': classId,
        'className': className,
        'subjectId': subjectId,
        'subjectName': subjectName,
        'fileURL': downloadURL,
        'fileType': fileType,
        'uploaderUID': uploaderUID,
        'uploaderName': uploaderName,
        'downloads': 0,
        'views': 0,
        'createdAt': FieldValue.serverTimestamp(),
      });

      // 3. Increment totalUploads for the user document
      await _db.collection('users').doc(uploaderUID).update({
        'totalUploads': FieldValue.increment(1),
      }).catchError((e) {
        debugPrint('Warning: Could not update user uploads count: $e');
      });
    } catch (e) {
      debugPrint('Error in NotesService.uploadNote: $e');
      rethrow;
    }
  }

  // Increment download count
  Future<void> incrementDownload(String noteId) async {
    await _db.collection('notes').doc(noteId).update({
      'downloads': FieldValue.increment(1),
    });
  }

  // Increment view count
  Future<void> incrementView(String noteId) async {
    await _db.collection('notes').doc(noteId).update({
      'views': FieldValue.increment(1),
    });
  }

  // Get note by ID
  Future<NoteModel> getNoteById(String noteId) async {
    final doc = await _db.collection('notes').doc(noteId).get();
    if (!doc.exists) {
      throw Exception('Note not found');
    }
    return NoteModel.fromFirestore(doc);
  }

  // Delete note (Admin only, or uploader)
  Future<void> deleteNote(String noteId, String uploaderUID) async {
    await _db.collection('notes').doc(noteId).delete();
    await _db.collection('users').doc(uploaderUID).update({
      'totalUploads': FieldValue.increment(-1),
    }).catchError((e) {
      debugPrint('Warning: Could not decrement user uploads count: $e');
    });
  }
}
