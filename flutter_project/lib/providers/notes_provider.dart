import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:firebase_storage/firebase_storage.dart';
import '../models/note_model.dart';

class NotesProvider extends ChangeNotifier {
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final FirebaseStorage _storage = FirebaseStorage.instance;

  List<Map<String, dynamic>> _classes = [];
  List<Map<String, dynamic>> _subjects = [];
  List<Map<String, dynamic>> _notes = []; // Map format for backwards compatibility
  bool _isLoading = false;

  // New Strongly-Typed Note Attributes
  List<NoteModel> _allNotes = [];
  List<NoteModel> _filteredNotes = [];
  String? _selectedClassId;
  String _searchQuery = '';

  // Getters
  List<Map<String, dynamic>> get classes => _classes;
  List<Map<String, dynamic>> get subjects => _subjects;
  List<Map<String, dynamic>> get notes => _notes;
  bool get isLoading => _isLoading;

  // Getters for strongly-typed note structures
  List<NoteModel> get allNotes => _allNotes;
  List<NoteModel> get filteredNotes => _filteredNotes;
  String? get selectedClassId => _selectedClassId;
  String get searchQuery => _searchQuery;

  void setLoading(bool val) {
    _isLoading = val;
    notifyListeners();
  }

  // Load all classes from /classes
  Future<void> fetchClasses() async {
    setLoading(true);
    try {
      QuerySnapshot snapshot = await _db.collection('classes').orderBy('createdAt', descending: true).get();
      _classes = snapshot.docs.map((doc) {
        var data = doc.data() as Map<String, dynamic>;
        data['classId'] = doc.id;
        return data;
      }).toList();
      notifyListeners();
    } catch (e) {
      debugPrint('Error fetching classes: $e');
    } finally {
      setLoading(false);
    }
  }

  // Load subjects for a class
  Future<void> fetchSubjects(String classId) async {
    setLoading(true);
    try {
      QuerySnapshot snapshot = await _db
          .collection('subjects')
          .where('classId', isEqualTo: classId)
          .orderBy('createdAt', descending: true)
          .get();
      _subjects = snapshot.docs.map((doc) {
        var data = doc.data() as Map<String, dynamic>;
        data['subjectId'] = doc.id;
        return data;
      }).toList();
      notifyListeners();
    } catch (e) {
      debugPrint('Error fetching subjects: $e');
    } finally {
      setLoading(false);
    }
  }

  // Load all notes from /notes
  Future<void> fetchNotes({String? classId, String? subjectId}) async {
    setLoading(true);
    try {
      Query query = _db.collection('notes');
      if (classId != null && classId.isNotEmpty) {
        query = query.where('classId', isEqualTo: classId);
      }
      if (subjectId != null && subjectId.isNotEmpty) {
        query = query.where('subjectId', isEqualTo: subjectId);
      }
      
      QuerySnapshot snapshot = await query.orderBy('createdAt', descending: true).get();
      _notes = snapshot.docs.map((doc) {
        var data = doc.data() as Map<String, dynamic>;
        data['noteId'] = doc.id;
        return data;
      }).toList();

      // Map document snapshots to strongly typed NoteModels
      _allNotes = snapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();
      
      // Keep track of active filters
      _applyFilters();
    } catch (e) {
      debugPrint('Error fetching notes: $e');
    } finally {
      setLoading(false);
    }
  }

  // Filter notes by class locally
  void filterByClass(String? classId) {
    _selectedClassId = classId;
    _applyFilters();
  }

  // Search query state modifier
  void search(String query) {
    _searchQuery = query;
    _applyFilters();
  }

  // Apply filters locally in memory
  void _applyFilters() {
    List<NoteModel> results = _allNotes;

    // Apply class filter if present
    if (_selectedClassId != null && _selectedClassId!.isNotEmpty) {
      results = results.where((note) => note.classId == _selectedClassId).toList();
    }

    // Apply search filter if present
    if (_searchQuery.trim().isNotEmpty) {
      final lowercaseQuery = _searchQuery.toLowerCase().trim();
      results = results.where((note) {
        return note.title.toLowerCase().contains(lowercaseQuery) ||
            note.subjectName.toLowerCase().contains(lowercaseQuery) ||
            note.description.toLowerCase().contains(lowercaseQuery) ||
            note.className.toLowerCase().contains(lowercaseQuery) ||
            note.uploaderName.toLowerCase().contains(lowercaseQuery);
      }).toList();
    }

    _filteredNotes = results;
    notifyListeners();
  }

  // Refresh data from firestore
  Future<void> refresh() async {
    _selectedClassId = null;
    _searchQuery = '';
    await fetchClasses();
    await fetchNotes();
  }

  // Upload a note file to Storage and save metadata to Firestore
  Future<void> uploadNote({
    required String title,
    required String description,
    required String classId,
    required String className,
    required String subjectId,
    required String subjectName,
    required String fileType, // "pdf", "image", "doc"
    required String fileName,
    required Uint8List fileBytes,
    required String uploaderUID,
    required String uploaderName,
  }) async {
    setLoading(true);
    try {
      // 1. Upload to Firebase Storage
      String path = 'notes/$uploaderUID/${DateTime.now().millisecondsSinceEpoch}_$fileName';
      Reference ref = _storage.ref().child(path);
      
      // Use putData for Web-compatible Uint8List uploads
      UploadTask uploadTask = ref.putData(
        fileBytes,
        SettableMetadata(contentType: _getContentType(fileType)),
      );
      
      TaskSnapshot snapshot = await uploadTask;
      String downloadURL = await snapshot.ref.getDownloadURL();

      // 2. Add document to Firestore /notes
      DocumentReference noteRef = await _db.collection('notes').add({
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
        debugPrint('Warning: Could not increment user uploads count: $e');
      });

      // Refresh list
      await fetchNotes();
    } catch (e) {
      debugPrint('Error uploading note: $e');
      rethrow;
    } finally {
      setLoading(false);
    }
  }

  // Record view
  Future<void> incrementViews(String noteId) async {
    try {
      await _db.collection('notes').doc(noteId).update({
        'views': FieldValue.increment(1),
      });
      // Update local state views count
      int index = _notes.indexWhere((note) => note['noteId'] == noteId);
      if (index != -1) {
        _notes[index]['views'] = (_notes[index]['views'] ?? 0) + 1;
      }
      
      int typedIdx = _allNotes.indexWhere((note) => note.id == noteId);
      if (typedIdx != -1) {
        _allNotes[typedIdx] = _allNotes[typedIdx].copyWith(views: _allNotes[typedIdx].views + 1);
        _applyFilters();
      }
    } catch (e) {
      debugPrint('Error incrementing views: $e');
    }
  }

  // Record download
  Future<void> incrementDownloads(String noteId) async {
    try {
      await _db.collection('notes').doc(noteId).update({
        'downloads': FieldValue.increment(1),
      });
      // Update local state downloads count
      int index = _notes.indexWhere((note) => note['noteId'] == noteId);
      if (index != -1) {
        _notes[index]['downloads'] = (_notes[index]['downloads'] ?? 0) + 1;
      }

      int typedIdx = _allNotes.indexWhere((note) => note.id == noteId);
      if (typedIdx != -1) {
        _allNotes[typedIdx] = _allNotes[typedIdx].copyWith(downloads: _allNotes[typedIdx].downloads + 1);
        _applyFilters();
      }
    } catch (e) {
      debugPrint('Error incrementing downloads: $e');
    }
  }

  // Delete note (Admin only, or uploader)
  Future<void> deleteNote(String noteId, String uploaderUID) async {
    setLoading(true);
    try {
      // Fetch note to get file URL (to delete from storage later if needed)
      DocumentSnapshot noteDoc = await _db.collection('notes').doc(noteId).get();
      if (noteDoc.exists) {
        // Delete Firestore document
        await _db.collection('notes').doc(noteId).delete();
        
        // Decrement user upload count
        await _db.collection('users').doc(uploaderUID).update({
          'totalUploads': FieldValue.increment(-1),
        }).catchError((e) {
          debugPrint('Warning: Could not decrement user uploads: $e');
        });

        // Filter local lists
        _notes.removeWhere((note) => note['noteId'] == noteId);
        _allNotes.removeWhere((note) => note.id == noteId);
        _applyFilters();
      }
    } catch (e) {
      debugPrint('Error deleting note: $e');
      rethrow;
    } finally {
      setLoading(false);
    }
  }

  // Helper to resolve content type
  String _getContentType(String fileType) {
    switch (fileType) {
      case 'pdf':
        return 'application/pdf';
      case 'image':
        return 'image/jpeg';
      case 'doc':
        return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
      default:
        return 'application/octet-stream';
    }
  }
}
