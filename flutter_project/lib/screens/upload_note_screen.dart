import 'dart:async';
import 'dart:typed_data';
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:file_picker/file_picker.dart';

import '../providers/auth_provider.dart';
import '../providers/notes_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/file_type_icon.dart';

class UploadNoteScreen extends StatefulWidget {
  final bool showBackButton;

  const UploadNoteScreen({
    super.key,
    this.showBackButton = true,
  });

  @override
  State<UploadNoteScreen> createState() => _UploadNoteScreenState();
}

class _UploadNoteScreenState extends State<UploadNoteScreen> with SingleTickerProviderStateMixin {
  final _formKey = GlobalKey<FormState>();
  final _titleController = TextEditingController();
  final _descController = TextEditingController();

  String? selectedClassId;
  String? selectedClassName;
  String? selectedSubjectId;
  String? selectedSubjectName;
  String fileType = 'pdf'; // Default

  String? fileName;
  Uint8List? fileBytes;
  int? fileSize;

  // Custom Progress & Animation state
  bool _isUploading = false;
  double _uploadProgress = 0.0;
  bool _uploadSuccess = false;
  Timer? _progressTimer;

  // Animation controller for checkmark pop-in
  late AnimationController _checkmarkController;
  late Animation<double> _scaleAnimation;

  @override
  void initState() {
    super.initState();
    _checkmarkController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 500),
    );
    _scaleAnimation = CurvedAnimation(
      parent: _checkmarkController,
      curve: Curves.elasticOut,
    );
    WidgetsBinding.instance.addPostFrameCallback((_) {
      Provider.of<NotesProvider>(context, listen: false).fetchClasses();
    });
  }

  @override
  void dispose() {
    _titleController.dispose();
    _descController.dispose();
    _progressTimer?.cancel();
    _checkmarkController.dispose();
    super.dispose();
  }

  Future<void> _pickFile() async {
    try {
      final result = await FilePicker.platform.pickFiles(
        type: FileType.custom,
        allowedExtensions: ['pdf', 'jpg', 'jpeg', 'png', 'docx'],
      );

      if (result != null && result.files.single.bytes != null) {
        final pickedFile = result.files.single;
        final extension = pickedFile.extension?.toLowerCase() ?? '';
        
        setState(() {
          fileName = pickedFile.name;
          fileBytes = pickedFile.bytes;
          fileSize = pickedFile.size;

          if (extension == 'pdf') {
            fileType = 'pdf';
          } else if (extension == 'docx') {
            fileType = 'doc';
          } else {
            fileType = 'image';
          }
        });
      }
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('File picking error: $e'), backgroundColor: Colors.redAccent),
      );
    }
  }

  String _formatFileSize(int bytes) {
    if (bytes < 1024) return '$bytes B';
    if (bytes < 1024 * 1024) return '${(bytes / 1024).toStringAsFixed(1)} KB';
    return '${(bytes / (1024 * 1024)).toStringAsFixed(1)} MB';
  }

  void _simulateProgress() {
    _progressTimer?.cancel();
    _uploadProgress = 0.0;
    _progressTimer = Timer.periodic(const Duration(milliseconds: 80), (timer) {
      setState(() {
        if (_uploadProgress < 0.90) {
          _uploadProgress += 0.02;
        } else {
          _progressTimer?.cancel();
        }
      });
    });
  }

  Future<void> _uploadNote() async {
    final auth = Provider.of<AuthProvider>(context, listen: false);
    final np = Provider.of<NotesProvider>(context, listen: false);

    if (!_formKey.currentState!.validate()) {
      return;
    }

    if (fileName == null || fileBytes == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please select a reference file to upload'),
          backgroundColor: Colors.redAccent,
        ),
      );
      return;
    }

    setState(() {
      _isUploading = true;
      _uploadSuccess = false;
    });
    _simulateProgress();

    try {
      await np.uploadNote(
        title: _titleController.text.trim(),
        description: _descController.text.trim(),
        classId: selectedClassId!,
        className: selectedClassName!,
        subjectId: selectedSubjectId!,
        subjectName: selectedSubjectName!,
        fileType: fileType,
        fileName: fileName!,
        fileBytes: fileBytes!,
        uploaderUID: auth.user?.uid ?? 'anonymous_student',
        uploaderName: auth.userData?['name'] ?? 'Anonymous Student',
      );

      // Finish progress and trigger checkmark
      _progressTimer?.cancel();
      setState(() {
        _uploadProgress = 1.0;
        _uploadSuccess = true;
      });
      _checkmarkController.forward();

      // Pause to let the student see the success confirmation animation, then route back
      await Future.delayed(const Duration(milliseconds: 1400));

      if (mounted) {
        context.go('/home');
      }
    } catch (e) {
      _progressTimer?.cancel();
      setState(() {
        _isUploading = false;
      });
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Upload failed: $e'),
            backgroundColor: Colors.redAccent,
          ),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final np = Provider.of<NotesProvider>(context);

    return Scaffold(
      backgroundColor: kBgColor,
      appBar: AppBar(
        backgroundColor: kSurfaceColor,
        elevation: 0,
        title: const Text(
          'Upload Reference Notes',
          style: TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary),
        ),
        leading: widget.showBackButton && !_isUploading
            ? IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: () {
                  if (Navigator.of(context).canPop()) {
                    Navigator.of(context).pop();
                  } else {
                    context.go('/home');
                  }
                },
              )
            : null,
      ),
      body: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(24.0),
          child: Container(
            maxWidth: 600,
            padding: const EdgeInsets.all(32.0),
            decoration: BoxDecoration(
              color: kCardColor,
              borderRadius: BorderRadius.circular(16.0),
              border: Border.all(color: kBorderColor, width: 1.5),
            ),
            child: _isUploading ? _buildUploadOverlay() : _buildUploadForm(np),
          ),
        ),
      ),
    );
  }

  // Beautiful status overlay for upload progress & completed checkmark
  Widget _buildUploadOverlay() {
    final percentage = (_uploadProgress * 100).toInt();

    return Column(
      mainAxisSize: MainAxisSize.min,
      mainAxisAlignment: MainAxisAlignment.center,
      children: [
        if (!_uploadSuccess) ...[
          const SizedBox(height: 20),
          const SizedBox(
            width: 54,
            height: 54,
            child: CircularProgressIndicator(
              valueColor: AlwaysStoppedAnimation<Color>(kVioletColor),
              strokeWidth: 4.5,
            ),
          ),
          const SizedBox(height: 24),
          Text(
            'Uploading Reference Files... $percentage%',
            style: const TextStyle(
              fontSize: 16,
              fontWeight: FontWeight.bold,
              color: kTextPrimary,
            ),
          ),
          const SizedBox(height: 12),
          Text(
            fileName ?? '',
            style: const TextStyle(color: kTextMuted, fontSize: 13),
            textAlign: Center,
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
          ),
          const SizedBox(height: 24),
          ClipRRect(
            borderRadius: BorderRadius.circular(8),
            child: LinearProgressIndicator(
              value: _uploadProgress,
              backgroundColor: kSurfaceColor,
              color: kVioletColor,
              minHeight: 8,
            ),
          ),
          const SizedBox(height: 20),
        ] else ...[
          // Gorgeous green success checkmark animation
          ScaleTransition(
            scale: _scaleAnimation,
            child: Container(
              width: 72,
              height: 72,
              decoration: const BoxDecoration(
                color: Colors.green,
                shape: BoxShape.circle,
                boxShadow: [
                  BoxShadow(
                    color: Colors.green,
                    blurRadius: 15,
                    spreadRadius: 2,
                  ),
                ],
              ),
              child: const Icon(
                Icons.check_rounded,
                color: Colors.white,
                size: 42,
              ),
            ),
          ),
          const SizedBox(height: 28),
          const Text(
            'Shared Successfully!',
            style: TextStyle(
              fontSize: 22,
              fontWeight: FontWeight.bold,
              color: kTextPrimary,
            ),
          ),
          const SizedBox(height: 8),
          const Text(
            'Your study notes are now public for all class students.',
            style: TextStyle(color: kTextMuted, fontSize: 13),
            textAlign: Center,
          ),
          const SizedBox(height: 20),
        ],
      ],
    );
  }

  // Primary upload form inputs UI
  Widget _buildUploadForm(NotesProvider np) {
    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Share Course Reference Notes',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: kTextPrimary),
          ),
          const SizedBox(height: 6),
          const Text(
            'Fill out the course topic details and choose a file to make it public.',
            style: TextStyle(color: kTextMuted, fontSize: 13),
          ),
          const Divider(height: 32),
          
          // Note Title Input
          TextFormField(
            controller: _titleController,
            style: const TextStyle(color: kTextPrimary, fontSize: 14),
            decoration: const InputDecoration(
              labelText: 'Note Title *',
              hintText: 'e.g. Unit 2 - Process Scheduling',
            ),
            validator: (v) => v == null || v.trim().isEmpty ? 'Note title is required' : null,
          ),
          const SizedBox(height: 20),
          
          // Description Input
          TextFormField(
            controller: _descController,
            style: const TextStyle(color: kTextPrimary, fontSize: 14),
            decoration: const InputDecoration(
              labelText: 'Description (Optional)',
              hintText: 'e.g. Detailed notes covers CPU Scheduling, SRTF & Round Robin',
            ),
            maxLines: 3,
          ),
          const SizedBox(height: 20),

          // Class & Subject select fields
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              // Class Selection Dropdown
              Expanded(
                child: DropdownButtonFormField<String>(
                  dropdownColor: kSurfaceColor,
                  decoration: const InputDecoration(labelText: 'Class *'),
                  hint: const Text('Select Class', style: TextStyle(color: kTextMuted, fontSize: 14)),
                  value: selectedClassId,
                  items: np.classes.map((cls) {
                    return DropdownMenuItem(
                      value: cls['classId'] as String,
                      child: Text(cls['name'] ?? '', style: const TextStyle(fontSize: 14)),
                    );
                  }).toList(),
                  validator: (v) => v == null ? 'Required' : null,
                  onChanged: (val) {
                    if (val == null) return;
                    final cls = np.classes.firstWhere((element) => element['classId'] == val);
                    setState(() {
                      selectedClassId = val;
                      selectedClassName = cls['name'];
                      selectedSubjectId = null;
                      selectedSubjectName = null;
                    });
                    np.fetchSubjects(val);
                  },
                ),
              ),
              const SizedBox(width: 16),

              // Subject Selection Dropdown
              Expanded(
                child: DropdownButtonFormField<String>(
                  dropdownColor: kSurfaceColor,
                  decoration: const InputDecoration(labelText: 'Subject *'),
                  hint: const Text('Select Subject', style: TextStyle(color: kTextMuted, fontSize: 14)),
                  value: selectedSubjectId,
                  items: np.subjects.map((sub) {
                    return DropdownMenuItem(
                      value: sub['subjectId'] as String,
                      child: Text(sub['name'] ?? '', style: const TextStyle(fontSize: 14)),
                    );
                  }).toList(),
                  validator: (v) => v == null ? 'Required' : null,
                  onChanged: (val) {
                    if (val == null) return;
                    final sub = np.subjects.firstWhere((element) => element['subjectId'] == val);
                    setState(() {
                      selectedSubjectId = val;
                      selectedSubjectName = sub['name'];
                    });
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 24),

          // Simulated Web File Picker UI
          InkWell(
            onTap: _pickFile,
            borderRadius: BorderRadius.circular(10.0),
            child: Container(
              padding: const EdgeInsets.symmetric(vertical: 24.0, horizontal: 16.0),
              decoration: BoxDecoration(
                color: kSurfaceColor,
                borderRadius: BorderRadius.circular(10.0),
                border: Border.all(color: kBorderColor, width: 1.5),
              ),
              child: Column(
                children: [
                  if (fileName == null) ...[
                    const Icon(Icons.cloud_upload_outlined, size: 44, color: kVioletColor),
                    const SizedBox(height: 12),
                    const Text(
                      'Click to Select Notes File',
                      style: TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary, fontSize: 15),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'Supports PDF, JPG/PNG, and DOCX',
                      style: TextStyle(fontSize: 12, color: kTextMuted),
                    ),
                  ] else ...[
                    Row(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        FileTypeIcon(fileType: fileType, size: 36),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                fileName!,
                                style: const TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary, fontSize: 14),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              const SizedBox(height: 4),
                              Text(
                                fileSize != null ? _formatFileSize(fileSize!) : 'Unknown Size',
                                style: const TextStyle(fontSize: 12, color: kTextMuted),
                              ),
                            ],
                          ),
                        ),
                        IconButton(
                          icon: const Icon(Icons.close, color: Colors.redAccent),
                          onPressed: () {
                            setState(() {
                              fileName = null;
                              fileBytes = null;
                              fileSize = null;
                            });
                          },
                        )
                      ],
                    ),
                  ],
                ],
              ),
            ),
          ),
          const SizedBox(height: 32),

          // Actions Buttons
          Row(
            children: [
              Expanded(
                child: OutlinedButton(
                  onPressed: () {
                    if (Navigator.of(context).canPop()) {
                      Navigator.of(context).pop();
                    } else {
                      context.go('/home');
                    }
                  },
                  child: const Text('Cancel'),
                ),
              ),
              const SizedBox(width: 16),
              Expanded(
                child: ElevatedButton(
                  onPressed: _uploadNote,
                  style: ElevatedButton.styleFrom(
                    backgroundColor: kVioletColor,
                  ),
                  child: const Text('Share Notes'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
