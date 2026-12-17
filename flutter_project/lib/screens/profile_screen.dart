import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:intl/intl.dart';

import '../providers/auth_provider.dart';
import '../providers/notes_provider.dart';
import '../models/note_model.dart';
import '../theme/app_theme.dart';
import '../widgets/note_card.dart';

class ProfileScreen extends StatefulWidget {
  final bool showBackButton;

  const ProfileScreen({
    super.key,
    this.showBackButton = false,
  });

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  bool _loadingNotes = false;
  List<NoteModel> _userNotes = [];
  int _totalDownloadsReceived = 0;

  @override
  void initState() {
    super.initState();
    _fetchUserNotes();
  }

  Future<void> _fetchUserNotes() async {
    final auth = Provider.of<AuthProvider>(context, listen: false);
    if (auth.user == null) return;

    setState(() {
      _loadingNotes = true;
    });

    try {
      final snapshot = await FirebaseFirestore.instance
          .collection('notes')
          .where('uploaderUID', isEqualTo: auth.user!.uid)
          .orderBy('createdAt', descending: true)
          .get();

      final notes = snapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();
      int downloadsCount = 0;
      for (var note in notes) {
        downloadsCount += note.downloads;
      }

      setState(() {
        _userNotes = notes;
        _totalDownloadsReceived = downloadsCount;
        _loadingNotes = false;
      });
    } catch (e) {
      setState(() {
        _loadingNotes = false;
      });
      debugPrint('Error loading user notes: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = Provider.of<AuthProvider>(context);
    final data = auth.userData ?? {};
    final String name = data['name'] ?? 'Student Name';
    final String email = data['email'] ?? 'student@university.edu';
    final String classId = data['classId'] ?? 'default';

    // Get class name
    final np = Provider.of<NotesProvider>(context);
    String className = 'General Student';
    if (classId != 'default') {
      final found = np.classes.firstWhere(
        (cls) => cls['classId'] == classId,
        orElse: () => {'name': 'BCA 3rd Semester'},
      );
      className = found['name'] ?? 'BCA 3rd Semester';
    }

    final String initials = name
        .trim()
        .split(' ')
        .map((n) => n.isNotEmpty ? n[0] : '')
        .take(2)
        .join()
        .toUpperCase();

    // Sizing rules
    final double screenWidth = MediaQuery.of(context).size.width;
    final int crossAxisCount = screenWidth > 1200 ? 4 : (screenWidth > 800 ? 3 : (screenWidth > 550 ? 2 : 1));
    final double gridRatio = screenWidth > 600 ? 1.4 : 1.45;

    return Scaffold(
      backgroundColor: kBgColor,
      appBar: AppBar(
        backgroundColor: kSurfaceColor,
        elevation: 0,
        title: const Text(
          'My StudySpark Profile',
          style: TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary),
        ),
        leading: widget.showBackButton
            ? IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: () => context.go('/home'),
              )
            : null,
      ),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _fetchUserNotes,
          color: kVioletColor,
          backgroundColor: kSurfaceColor,
          child: SingleChildScrollView(
            physics: const AlwaysScrollableScrollPhysics(),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 24.0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Upper Profile card with avatar & metadata
                  Container(
                    padding: const EdgeInsets.all(28.0),
                    decoration: BoxDecoration(
                      color: kCardColor,
                      borderRadius: BorderRadius.circular(16.0),
                      border: Border.all(color: kBorderColor, width: 1.5),
                    ),
                    child: Column(
                      children: [
                        // Avatar Circle
                        Container(
                          width: 80,
                          height: 80,
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            color: kVioletColor.withOpacity(0.18),
                            border: Border.all(color: kVioletColor, width: 2),
                          ),
                          child: Center(
                            child: Text(
                              initials.isNotEmpty ? initials : 'ST',
                              style: const TextStyle(
                                fontSize: 28,
                                fontWeight: FontWeight.bold,
                                color: kVioletLight,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 18),

                        // User names & classes
                        Text(
                          name,
                          style: const TextStyle(
                            fontSize: 22,
                            fontWeight: FontWeight.bold,
                            color: kTextPrimary,
                            letterSpacing: -0.3,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          email,
                          style: const TextStyle(
                            color: kTextMuted,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                          decoration: BoxDecoration(
                            color: kSurfaceColor,
                            borderRadius: BorderRadius.circular(20),
                            border: Border.all(color: kBorderColor),
                          ),
                          child: Text(
                            className,
                            style: const TextStyle(
                              color: kVioletLight,
                              fontSize: 11,
                              fontWeight: FontWeight.bold,
                            ),
                          ),
                        ),
                        const SizedBox(height: 24),

                        // Profile Stats panels row
                        Row(
                          children: [
                            Expanded(
                              child: Container(
                                padding: const EdgeInsets.all(16.0),
                                decoration: BoxDecoration(
                                  color: kSurfaceColor,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: kBorderColor),
                                ),
                                child: Column(
                                  children: [
                                    Text(
                                      '${_userNotes.length}',
                                      style: const TextStyle(
                                        fontSize: 20,
                                        fontWeight: FontWeight.w900,
                                        color: kTextPrimary,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    const Text(
                                      'Your Uploads',
                                      style: TextStyle(color: kTextMuted, fontSize: 11, fontWeight: FontWeight.bold),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Container(
                                padding: const EdgeInsets.all(16.0),
                                decoration: BoxDecoration(
                                  color: kSurfaceColor,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: kBorderColor),
                                ),
                                child: Column(
                                  children: [
                                    Text(
                                      '$_totalDownloadsReceived',
                                      style: const TextStyle(
                                        fontSize: 20,
                                        fontWeight: FontWeight.w900,
                                        color: kAmberColor,
                                      ),
                                    ),
                                    const SizedBox(height: 4),
                                    const Text(
                                      'Downloads Received',
                                      style: TextStyle(color: kTextMuted, fontSize: 11, fontWeight: FontWeight.bold),
                                    ),
                                  ],
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 28),

                  // "Your Shared Notes" grid heading
                  const Text(
                    'Your Shared Reference Notes',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                      color: kTextPrimary,
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Grid view / List of user's notes
                  _loadingNotes
                      ? const Center(child: Padding(padding: EdgeInsets.all(40), child: CircularProgressIndicator(color: kVioletColor)))
                      : _userNotes.isEmpty
                          ? _buildEmptyState()
                          : GridView.builder(
                              shrinkWrap: true,
                              physics: const NeverScrollableScrollPhysics(),
                              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                                crossAxisCount: crossAxisCount,
                                mainAxisSpacing: 16,
                                crossAxisSpacing: 16,
                                childAspectRatio: gridRatio,
                              ),
                              itemCount: _userNotes.length,
                              itemBuilder: (context, index) {
                                final note = _userNotes[index];
                                return NoteCard(
                                  note: note,
                                  onTap: () {
                                    context.push('/note-detail/${note.id}');
                                  },
                                );
                              },
                            ),
                  const SizedBox(height: 36),

                  // Log Out Button at bottom of the profile
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: () async {
                        await auth.signOut();
                        if (context.mounted) context.go('/login');
                      },
                      icon: const Icon(Icons.logout_rounded, color: Colors.redAccent, size: 18),
                      label: const Text(
                        'Log Out of StudySpark',
                        style: TextStyle(color: Colors.redAccent, fontSize: 14),
                      ),
                      style: OutlinedButton.styleFrom(
                        padding: const EdgeInsets.symmetric(vertical: 14),
                        side: const BorderSide(color: Colors.redAccent, width: 1.2),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Container(
      padding: const EdgeInsets.all(40.0),
      decoration: BoxDecoration(
        color: kCardColor,
        borderRadius: BorderRadius.circular(16.0),
        border: Border.all(color: kBorderColor, width: 1.5),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.folder_off_rounded,
            size: 54,
            color: kTextMuted,
          ),
          const SizedBox(height: 16),
          const Text(
            'You haven\'t uploaded any notes yet. Share your first!',
            style: TextStyle(
              color: kTextPrimary,
              fontSize: 14,
              fontWeight: FontWeight.bold,
            ),
            textAlign: Center,
          ),
          const SizedBox(height: 6),
          const Text(
            'Share course reference files, diagrams or assignments directly with your class.',
            style: TextStyle(color: kTextMuted, fontSize: 12),
            textAlign: Center,
          ),
        ],
      ),
    );
  }
}
