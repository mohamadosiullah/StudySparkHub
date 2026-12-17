import 'package:cloud_firestore/cloud_firestore.dart';
import '../models/class_model.dart';
import '../models/subject_model.dart';

class ClassService {
  final FirebaseFirestore _db = FirebaseFirestore.instance;

  // Get all classes
  Future<List<ClassModel>> getAllClasses() async {
    final snapshot = await _db
        .collection('classes')
        .orderBy('createdAt', descending: true)
        .get();
    return snapshot.docs.map((doc) => ClassModel.fromFirestore(doc)).toList();
  }

  // Get subjects filtered by class ID
  Future<List<SubjectModel>> getSubjectsByClass(String classId) async {
    final snapshot = await _db
        .collection('subjects')
        .where('classId', isEqualTo: classId)
        .orderBy('createdAt', descending: true)
        .get();
    return snapshot.docs.map((doc) => SubjectModel.fromFirestore(doc)).toList();
  }
}
