import 'package:cloud_firestore/cloud_firestore.dart';

class SubjectModel {
  final String id;
  final String name;
  final String classId;
  final DateTime? createdAt;

  SubjectModel({
    required this.id,
    required this.name,
    required this.classId,
    this.createdAt,
  });

  factory SubjectModel.fromFirestore(DocumentSnapshot doc) {
    final data = doc.data() as Map<String, dynamic>? ?? {};
    
    DateTime? parsedDate;
    if (data['createdAt'] != null) {
      if (data['createdAt'] is Timestamp) {
        parsedDate = (data['createdAt'] as Timestamp).toDate();
      } else if (data['createdAt'] is String) {
        parsedDate = DateTime.tryParse(data['createdAt']);
      }
    }

    return SubjectModel(
      id: doc.id,
      name: data['name'] ?? '',
      classId: data['classId'] ?? '',
      createdAt: parsedDate,
    );
  }

  factory SubjectModel.fromMap(Map<String, dynamic> data, String docId) {
    DateTime? parsedDate;
    if (data['createdAt'] != null) {
      if (data['createdAt'] is Timestamp) {
        parsedDate = (data['createdAt'] as Timestamp).toDate();
      } else if (data['createdAt'] is String) {
        parsedDate = DateTime.tryParse(data['createdAt']);
      }
    }

    return SubjectModel(
      id: docId,
      name: data['name'] ?? '',
      classId: data['classId'] ?? '',
      createdAt: parsedDate,
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'name': name,
      'classId': classId,
      if (createdAt != null) 'createdAt': Timestamp.fromDate(createdAt!),
    };
  }
}
