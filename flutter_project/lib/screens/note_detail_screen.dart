import 'dart:html' as html;
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../models/note_model.dart';
import '../providers/notes_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/file_type_icon.dart';

class NoteDetailScreen extends StatefulWidget {
  final String noteId;

  const NoteDetailScreen({
    super.key,
    required this.noteId,
  });

  @override
  State<NoteDetailScreen> createState() => _NoteDetailScreenState();
}

class _NoteDetailScreenState extends State<NoteDetailScreen> {
  NoteModel? _note;
  bool _isLoading = true;
  String? _errorMessage;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadNoteAndIncrementViews();
    });
  }

  Future<void> _loadNoteAndIncrementViews() async {
    final np = Provider.of<NotesProvider>(context, listen: false);
    
    try {
      // 1. Try to find locally first to avoid network lag
      NoteModel? foundNote;
      final localList = np.allNotes.where((n) => n.id == widget.noteId);
      if (localList.isNotEmpty) {
        foundNote = localList.first;
      }

      if (foundNote == null) {
        // Fetch from Provider fetchNotes which gets all notes
        await np.fetchNotes();
        final updatedList = np.allNotes.where((n) => n.id == widget.noteId);
        if (updatedList.isNotEmpty) {
          foundNote = updatedList.first;
        }
      }

      if (foundNote != null) {
        setState(() {
          _note = foundNote;
          _isLoading = false;
        });
        
        // 2. Increment view count
        await np.incrementViews(widget.noteId);
        
        // Update local note object views counter
        setState(() {
          _note = _note?.copyWith(views: _note!.views + 1);
        });
      } else {
        setState(() {
          _errorMessage = 'Notes document not found on StudySpark.';
          _isLoading = false;
        });
      }
    } catch (e) {
      setState(() {
        _errorMessage = 'Error loading notes: $e';
        _isLoading = false;
      });
    }
  }

  void _downloadOrOpenFile() async {
    if (_note == null) return;

    final np = Provider.of<NotesProvider>(context, listen: false);
    try {
      // 1. Increment download count in Firebase
      await np.incrementDownloads(_note!.id);
      
      setState(() {
        _note = _note?.copyWith(downloads: _note!.downloads + 1);
      });

      // 2. Open file URL in new tab / download
      html.window.open(_note!.fileURL, '_blank');
      
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Downloading note: ${_note!.title}...'),
          backgroundColor: Colors.green,
        ),
      );
    } catch (e) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Could not open file: $e'),
          backgroundColor: Colors.redAccent,
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Scaffold(
        backgroundColor: kBgColor,
        body: Center(
          child: CircularProgressIndicator(color: kVioletColor),
        ),
      );
    }

    if (_errorMessage != null || _note == null) {
      return Scaffold(
        backgroundColor: kBgColor,
        appBar: AppBar(backgroundColor: kSurfaceColor, elevation: 0),
        body: Center(
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Icon(Icons.error_outline_rounded, color: Colors.redAccent, size: 64),
              const SizedBox(height: 16),
              Text(
                _errorMessage ?? 'Notes not found',
                style: const TextStyle(color: kTextPrimary, fontSize: 18, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => context.go('/home'),
                child: const Text('Go to Home'),
              ),
            ],
          ),
        ),
      );
    }

    final formattedDate = DateFormat('MMMM dd, yyyy').format(_note!.createdAt);
    final String uploaderInitials = _note!.uploaderName
        .trim()
        .split(' ')
        .map((n) => n.isNotEmpty ? n[0] : '')
        .take(2)
        .join()
        .toUpperCase();

    return Scaffold(
      backgroundColor: kBgColor,
      appBar: AppBar(
        backgroundColor: kSurfaceColor,
        elevation: 0,
        title: Text(
          _note!.title,
          style: const TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        leading: IconButton(
          icon: const Icon(Icons.arrow_back),
          onPressed: () {
            if (Navigator.of(context).canPop()) {
              Navigator.of(context).pop();
            } else {
              context.go('/home');
            }
          },
        ),
      ),
      body: Row(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          // Left Area: Interactive Document File Viewer / Fallback View (Expands)
          Expanded(
            flex: 3,
            child: Container(
              color: kBgColor,
              child: Center(
                child: Padding(
                  padding: const EdgeInsets.all(24.0),
                  child: _buildFileViewerSection(),
                ),
              ),
            ),
          ),

          // Right Area: Details & Actions Panel (Fixed width on desktop, hidden on very narrow screens)
          if (MediaQuery.of(context).size.width > 800)
            Container(
              width: 380,
              decoration: const BoxDecoration(
                color: kSurfaceColor,
                border: Border(left: BorderSide(color: kBorderColor, width: 1.5)),
              ),
              padding: const EdgeInsets.all(24.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  _buildDetailsPanel(uploaderInitials, formattedDate),
                  const Spacer(),
                  _buildDownloadButton(),
                ],
              ),
            ),
        ],
      ),
      // Bottom drawer details for mobile screens
      bottomNavigationBar: MediaQuery.of(context).size.width <= 800
          ? Container(
              color: kSurfaceColor,
              padding: const EdgeInsets.all(20),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  const Text(
                    'Note details',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 16, color: kTextPrimary),
                  ),
                  const SizedBox(height: 8),
                  Text(
                    _note!.description.isNotEmpty ? _note!.description : 'No description provided.',
                    style: const TextStyle(color: kTextMuted, fontSize: 13),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 16),
                  _buildDownloadButton(),
                ],
              ),
            )
          : null,
    );
  }

  Widget _buildFileViewerSection() {
    if (_note!.fileType == 'image') {
      return Container(
        decoration: BoxDecoration(
          color: kCardColor,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: kBorderColor, width: 1.5),
        ),
        clipBehavior: Clip.antiAlias,
        child: InteractiveViewer(
          maxScale: 4.0,
          minScale: 0.5,
          child: Image.network(
            _note!.fileURL,
            fit: BoxFit.contain,
            loadingBuilder: (context, child, loadingProgress) {
              if (loadingProgress == null) return child;
              return const Center(child: CircularProgressIndicator(color: kVioletColor));
            },
            errorBuilder: (context, error, stackTrace) {
              return const Center(
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(Icons.broken_image_rounded, size: 64, color: kTextMuted),
                    SizedBox(height: 12),
                    Text('Could not load image preview.', style: TextStyle(color: kTextMuted)),
                  ],
                ),
              );
            },
          ),
        ),
      );
    } else if (_note!.fileType == 'pdf') {
      // PDF Web Preview fallback
      return Container(
        maxWidth: 600,
        padding: const EdgeInsets.all(32),
        decoration: BoxDecoration(
          color: kCardColor,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: kBorderColor, width: 1.5),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: kVioletColor.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.picture_as_pdf_rounded, size: 72, color: kVioletColor),
            ),
            const SizedBox(height: 24),
            Text(
              _note!.title,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: kTextPrimary),
              textAlign: Center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 8),
            Text(
              'PDF Documents are optimized for downloading & viewing.',
              style: TextStyle(color: kTextMuted.withOpacity(0.8), fontSize: 13),
              textAlign: Center,
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: 250,
              child: ElevatedButton.icon(
                onPressed: _downloadOrOpenFile,
                icon: const Icon(Icons.open_in_new_rounded),
                label: const Text('Open PDF Document'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: kVioletColor,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
              ),
            ),
          ],
        ),
      );
    } else {
      // Word document or other fallback
      return Container(
        maxWidth: 600,
        padding: const EdgeInsets.all(32),
        decoration: BoxDecoration(
          color: kCardColor,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: kBorderColor, width: 1.5),
        ),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(24),
              decoration: BoxDecoration(
                color: kAmberColor.withOpacity(0.1),
                shape: BoxShape.circle,
              ),
              child: const Icon(Icons.article_rounded, size: 72, color: kAmberColor),
            ),
            const SizedBox(height: 24),
            Text(
              _note!.title,
              style: const TextStyle(fontSize: 20, fontWeight: FontWeight.bold, color: kTextPrimary),
              textAlign: Center,
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
            ),
            const SizedBox(height: 8),
            const Text(
              'Word documents can be viewed directly after downloading.',
              style: TextStyle(color: kTextMuted, fontSize: 13),
              textAlign: Center,
            ),
            const SizedBox(height: 32),
            SizedBox(
              width: 250,
              child: ElevatedButton.icon(
                onPressed: _downloadOrOpenFile,
                icon: const Icon(Icons.download_rounded),
                label: const Text('Open Document File'),
                style: ElevatedButton.styleFrom(
                  backgroundColor: kAmberColor,
                  foregroundColor: Colors.white,
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
              ),
            ),
          ],
        ),
      );
    }
  }

  Widget _buildDetailsPanel(String uploaderInitials, String formattedDate) {
    return SingleChildScrollView(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Class Badge
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12.0, vertical: 6.0),
            decoration: BoxDecoration(
              color: kVioletColor.withOpacity(0.12),
              border: Border.all(color: kVioletColor.withOpacity(0.3)),
              borderRadius: BorderRadius.circular(20.0),
            ),
            child: Text(
              _note!.className,
              style: const TextStyle(color: kVioletLight, fontSize: 12, fontWeight: FontWeight.bold),
            ),
          ),
          const SizedBox(height: 12),
          
          // Note Title
          Text(
            _note!.title,
            style: const TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: kTextPrimary),
          ),
          const SizedBox(height: 4),
          Text(
            'Subject: ${_note!.subjectName}',
            style: const TextStyle(fontSize: 14, color: kTextMuted, fontWeight: FontWeight.w500),
          ),
          
          const Divider(height: 32),
          
          // Shared by uploader info
          const Text('SHARED BY', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: kTextMuted, letterSpacing: 0.5)),
          const SizedBox(height: 10),
          Row(
            children: [
              CircleAvatar(
                radius: 20,
                backgroundColor: kVioletColor.withOpacity(0.15),
                child: Text(
                  uploaderInitials.isNotEmpty ? uploaderInitials : 'ST',
                  style: const TextStyle(fontSize: 14, fontWeight: FontWeight.bold, color: kVioletColor),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      _note!.uploaderName,
                      style: const TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary, fontSize: 14),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      'Uploaded $formattedDate',
                      style: const TextStyle(color: kTextMuted, fontSize: 11),
                    ),
                  ],
                ),
              ),
            ],
          ),

          const Divider(height: 32),

          // File stats
          const Text('DOCUMENT METRICS', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: kTextMuted, letterSpacing: 0.5)),
          const SizedBox(height: 12),
          Row(
            children: [
              _buildMetricWidget(Icons.remove_red_eye_outlined, '${_note!.views}', 'Views'),
              const SizedBox(width: 24),
              _buildMetricWidget(Icons.download_rounded, '${_note!.downloads}', 'Downloads'),
            ],
          ),

          const Divider(height: 32),

          // Description
          const Text('DESCRIPTION', style: TextStyle(fontSize: 11, fontWeight: FontWeight.bold, color: kTextMuted, letterSpacing: 0.5)),
          const SizedBox(height: 10),
          Text(
            _note!.description.isNotEmpty ? _note!.description : 'No description provided for this notes entry.',
            style: const TextStyle(color: kTextPrimary, fontSize: 13, height: 1.4),
          ),
        ],
      ),
    );
  }

  Widget _buildMetricWidget(IconData icon, String value, String label) {
    return Row(
      children: [
        Container(
          padding: const EdgeInsets.all(8),
          decoration: BoxDecoration(
            color: kCardColor,
            borderRadius: BorderRadius.circular(10),
          ),
          child: Icon(icon, color: kVioletLight, size: 20),
        ),
        const SizedBox(width: 10),
        Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(value, style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 15, color: kTextPrimary)),
            Text(label, style: const TextStyle(fontSize: 11, color: kTextMuted)),
          ],
        )
      ],
    );
  }

  Widget _buildDownloadButton() {
    return SizedBox(
      width: double.infinity,
      child: ElevatedButton.icon(
        onPressed: _downloadOrOpenFile,
        icon: const Icon(Icons.download_for_offline_rounded, size: 22),
        label: const Text('Download Notes File'),
        style: ElevatedButton.styleFrom(
          backgroundColor: kAmberColor,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(vertical: 18),
          elevation: 5,
          shadowColor: kAmberColor.withOpacity(0.3),
        ),
      ),
    );
  }
}
