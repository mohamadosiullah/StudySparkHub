import 'package:cloud_firestore/cloud_firestore.dart';

class NoteModel {
  final String id;
  final String title;
  final String description;
  final String classId;
  final String className;
  final String subjectId;
  final String subjectName;
  final String fileURL;
  final String fileType; // pdf, image, doc
  final String uploaderUID;
  final String uploaderName;
  final int downloads;
  final int views;
  final DateTime createdAt;

  NoteModel({
    required this.id,
    required this.title,
    required this.description,
    required this.classId,
    required this.className,
    required this.subjectId,
    required this.subjectName,
    required this.fileURL,
    required this.fileType,
    required this.uploaderUID,
    required this.uploaderName,
    required this.downloads,
    required this.views,
    required this.createdAt,
  });

  factory NoteModel.fromFirestore(DocumentSnapshot doc) {
    final data = doc.data() as Map<String, dynamic>? ?? {};
    
    // Parse createdAt timestamp safely
    DateTime parsedDate = DateTime.now();
    if (data['createdAt'] != null) {
      if (data['createdAt'] is Timestamp) {
        parsedDate = (data['createdAt'] as Timestamp).toDate();
      } else if (data['createdAt'] is String) {
        parsedDate = DateTime.tryParse(data['createdAt']) ?? DateTime.now();
      }
    }

    return NoteModel(
      id: doc.id,
      title: data['title'] ?? '',
      description: data['description'] ?? '',
      classId: data['classId'] ?? '',
      className: data['className'] ?? '',
      subjectId: data['subjectId'] ?? '',
      subjectName: data['subjectName'] ?? '',
      fileURL: data['fileURL'] ?? '',
      fileType: data['fileType'] ?? 'pdf',
      uploaderUID: data['uploaderUID'] ?? '',
      uploaderName: data['uploaderName'] ?? 'Anonymous',
      downloads: (data['downloads'] as num?)?.toInt() ?? 0,
      views: (data['views'] as num?)?.toInt() ?? 0,
      createdAt: parsedDate,
    );
  }

  factory NoteModel.fromMap(Map<String, dynamic> data, String docId) {
    DateTime parsedDate = DateTime.now();
    if (data['createdAt'] != null) {
      if (data['createdAt'] is Timestamp) {
        parsedDate = (data['createdAt'] as Timestamp).toDate();
      } else if (data['createdAt'] is String) {
        parsedDate = DateTime.tryParse(data['createdAt']) ?? DateTime.now();
      }
    }

    return NoteModel(
      id: docId,
      title: data['title'] ?? '',
      description: data['description'] ?? '',
      classId: data['classId'] ?? '',
      className: data['className'] ?? '',
      subjectId: data['subjectId'] ?? '',
      subjectName: data['subjectName'] ?? '',
      fileURL: data['fileURL'] ?? '',
      fileType: data['fileType'] ?? 'pdf',
      uploaderUID: data['uploaderUID'] ?? '',
      uploaderName: data['uploaderName'] ?? 'Anonymous',
      downloads: (data['downloads'] as num?)?.toInt() ?? 0,
      views: (data['views'] as num?)?.toInt() ?? 0,
      createdAt: parsedDate,
    );
  }

  Map<String, dynamic> toFirestore() {
    return {
      'title': title,
      'description': description,
      'classId': classId,
      'className': className,
      'subjectId': subjectId,
      'subjectName': subjectName,
      'fileURL': fileURL,
      'fileType': fileType,
      'uploaderUID': uploaderUID,
      'uploaderName': uploaderName,
      'downloads': downloads,
      'views': views,
      'createdAt': Timestamp.fromDate(createdAt),
    };
  }

  NoteModel copyWith({
    String? id,
    String? title,
    String? description,
    String? classId,
    String? className,
    String? subjectId,
    String? subjectName,
    String? fileURL,
    String? fileType,
    String? uploaderUID,
    String? uploaderName,
    int? downloads,
    int? views,
    DateTime? createdAt,
  }) {
    return NoteModel(
      id: id ?? this.id,
      title: title ?? this.title,
      description: description ?? this.description,
      classId: classId ?? this.classId,
      className: className ?? this.className,
      subjectId: subjectId ?? this.subjectId,
      subjectName: subjectName ?? this.subjectName,
      fileURL: fileURL ?? this.fileURL,
      fileType: fileType ?? this.fileType,
      uploaderUID: uploaderUID ?? this.uploaderUID,
      uploaderName: uploaderName ?? this.uploaderName,
      downloads: downloads ?? this.downloads,
      views: views ?? this.views,
      createdAt: createdAt ?? this.createdAt,
    );
  }
}
