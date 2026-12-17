import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:intl/intl.dart';

import '../../models/user_model.dart';
import '../../models/note_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/notes_provider.dart';
import '../../services/admin_service.dart';
import '../../theme/app_theme.dart';
import '../../widgets/class_pill.dart';
import '../../widgets/file_type_icon.dart';

class AdminDashboardScreen extends StatefulWidget {
  const AdminDashboardScreen({super.key});

  @override
  State<AdminDashboardScreen> createState() => _AdminDashboardScreenState();
}

class _AdminDashboardScreenState extends State<AdminDashboardScreen> {
  int _currentIndex = 0;
  final AdminService _adminService = AdminService();

  // Overview Stats state
  bool _statsLoading = false;
  int _totalNotes = 0;
  int _totalStudents = 0;
  int _totalDownloads = 0;
  int _totalClasses = 0;
  List<NoteModel> _topDownloadedNotes = [];
  List<NoteModel> _recentUploadedNotes = [];

  // Notes tab search / filter
  final TextEditingController _notesSearchController = TextEditingController();
  String _selectedClassId = '';

  // Class Management state
  final TextEditingController _classController = TextEditingController();
  final TextEditingController _subjectController = TextEditingController();

  @override
  void initState() {
    super.initState();
    _fetchOverviewStats();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final np = Provider.of<NotesProvider>(context, listen: false);
      np.fetchClasses();
      np.fetchNotes();
    });
  }

  @override
  void dispose() {
    _notesSearchController.dispose();
    _classController.dispose();
    _subjectController.dispose();
    super.dispose();
  }

  Future<void> _fetchOverviewStats() async {
    setState(() {
      _statsLoading = true;
    });
    try {
      final stats = await _adminService.getDashboardStats();
      
      // Get top downloaded and recent uploaded notes from Firestore
      final notesSnapshot = await FirebaseFirestore.instance
          .collection('notes')
          .orderBy('downloads', descending: true)
          .limit(5)
          .get();
      final topNotes = notesSnapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();

      final recentSnapshot = await FirebaseFirestore.instance
          .collection('notes')
          .orderBy('createdAt', descending: true)
          .limit(10)
          .get();
      final recentNotes = recentSnapshot.docs.map((doc) => NoteModel.fromFirestore(doc)).toList();

      setState(() {
        _totalNotes = stats['totalNotes'] ?? 0;
        _totalStudents = stats['totalStudents'] ?? 0;
        _totalDownloads = stats['totalDownloads'] ?? 0;
        _totalClasses = stats['totalClasses'] ?? 0;
        _topDownloadedNotes = topNotes;
        _recentUploadedNotes = recentNotes;
        _statsLoading = false;
      });
    } catch (e) {
      setState(() {
        _statsLoading = false;
      });
      debugPrint('Error loading stats: $e');
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = Provider.of<AuthProvider>(context);
    final np = Provider.of<NotesProvider>(context);

    final double screenWidth = MediaQuery.of(context).size.width;
    final bool isDesktop = screenWidth > 900;

    Widget bodyContent;
    switch (_currentIndex) {
      case 0:
        bodyContent = _buildOverviewTab();
        break;
      case 1:
        bodyContent = _buildNotesManagementTab(np);
        break;
      case 2:
        bodyContent = _buildUsersManagementTab();
        break;
      case 3:
        bodyContent = _buildClassesTab(np);
        break;
      default:
        bodyContent = _buildOverviewTab();
    }

    return Scaffold(
      backgroundColor: kBgColor,
      appBar: AppBar(
        backgroundColor: kSurfaceColor,
        elevation: 0,
        title: Row(
          children: [
            const Icon(
              Icons.bolt_rounded,
              color: kAmberColor,
              size: 28,
            ),
            const SizedBox(width: 6),
            const Text(
              'StudySpark',
              style: TextStyle(
                fontWeight: FontWeight.bold,
                fontSize: 20,
                color: kTextPrimary,
              ),
            ),
            const SizedBox(width: 12),
            Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
              decoration: BoxDecoration(
                color: Colors.redAccent.withOpacity(0.15),
                borderRadius: BorderRadius.circular(20),
                border: Border.all(color: Colors.redAccent.withOpacity(0.4)),
              ),
              child: const Text(
                'Admin Panel',
                style: TextStyle(
                  color: Colors.redAccent,
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                ),
              ),
            ),
          ],
        ),
        actions: [
          Text(
            auth.userData?['name'] ?? 'Admin',
            style: const TextStyle(
              color: kTextPrimary,
              fontWeight: FontWeight.bold,
              fontSize: 14,
            ),
          ),
          const SizedBox(width: 8),
          IconButton(
            icon: const Icon(Icons.logout_rounded, color: Colors.redAccent),
            tooltip: 'Sign Out',
            onPressed: () async {
              await auth.signOut();
              if (context.mounted) context.go('/login');
            },
          ),
          const SizedBox(width: 16),
        ],
      ),
      body: Row(
        children: [
          // Sidebar for Desktop Screen Layout
          if (isDesktop)
            NavigationRail(
              selectedIndex: _currentIndex,
              onDestinationSelected: (int index) {
                setState(() {
                  _currentIndex = index;
                });
                if (index == 0) {
                  _fetchOverviewStats();
                }
              },
              backgroundColor: kSurfaceColor,
              indicatorColor: kVioletColor.withOpacity(0.24),
              selectedIconTheme: const IconThemeData(color: kVioletLight),
              unselectedIconTheme: const IconThemeData(color: kTextMuted),
              selectedLabelTextStyle: const TextStyle(
                color: kVioletLight,
                fontWeight: FontWeight.bold,
                fontSize: 13,
              ),
              unselectedLabelTextStyle: const TextStyle(
                color: kTextMuted,
                fontSize: 12,
              ),
              labelType: NavigationRailLabelType.all,
              destinations: const [
                NavigationRailDestination(
                  icon: Icon(Icons.dashboard_rounded),
                  selectedIcon: Icon(Icons.dashboard_rounded, color: kVioletColor),
                  label: Text('Overview'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.folder_shared_rounded),
                  selectedIcon: Icon(Icons.folder_shared_rounded, color: kVioletColor),
                  label: Text('Notes'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.people_alt_rounded),
                  selectedIcon: Icon(Icons.people_alt_rounded, color: kVioletColor),
                  label: Text('Users'),
                ),
                NavigationRailDestination(
                  icon: Icon(Icons.school_rounded),
                  selectedIcon: Icon(Icons.school_rounded, color: kVioletColor),
                  label: Text('Classes'),
                ),
              ],
            ),
          
          // Main Body Dashboard Content
          Expanded(
            child: bodyContent,
          ),
        ],
      ),
      bottomNavigationBar: !isDesktop
          ? BottomNavigationBar(
              currentIndex: _currentIndex,
              onTap: (index) {
                setState(() {
                  _currentIndex = index;
                });
                if (index == 0) {
                  _fetchOverviewStats();
                }
              },
              type: BottomNavigationBarType.fixed,
              backgroundColor: kSurfaceColor,
              selectedItemColor: kVioletColor,
              unselectedItemColor: kTextMuted,
              selectedLabelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 11),
              unselectedLabelStyle: const TextStyle(fontSize: 10),
              items: const [
                BottomNavigationBarItem(
                  icon: Icon(Icons.dashboard_rounded),
                  label: 'Overview',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.folder_shared_rounded),
                  label: 'Notes',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.people_alt_rounded),
                  label: 'Users',
                ),
                BottomNavigationBarItem(
                  icon: Icon(Icons.school_rounded),
                  label: 'Classes',
                ),
              ],
            )
          : null,
    );
  }

  // ==========================================
  // TAB 1: OVERVIEW TAB
  // ==========================================
  Widget _buildOverviewTab() {
    if (_statsLoading) {
      return const Center(child: CircularProgressIndicator(color: kVioletColor));
    }

    final double screenWidth = MediaQuery.of(context).size.width;
    final int gridCount = screenWidth > 1200 ? 4 : (screenWidth > 600 ? 2 : 1);

    return RefreshIndicator(
      onRefresh: _fetchOverviewStats,
      color: kVioletColor,
      backgroundColor: kSurfaceColor,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.all(24.0),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Dashboard Overview',
              style: TextStyle(
                fontSize: 24,
                fontWeight: FontWeight.bold,
                color: kTextPrimary,
              ),
            ),
            const SizedBox(height: 18),

            // Responsive stats cards grid
            GridView(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: gridCount,
                mainAxisSpacing: 16,
                crossAxisSpacing: 16,
                childAspectRatio: screenWidth > 600 ? 2.3 : 3.0,
              ),
              children: [
                _buildStatCard('Total Shared Notes', _totalNotes, Icons.folder_shared_rounded, kVioletColor),
                _buildStatCard('Registered Students', _totalStudents, Icons.people_alt_rounded, Colors.tealAccent),
                _buildStatCard('Total Downloads', _totalDownloads, Icons.cloud_download_rounded, kAmberColor),
                _buildStatCard('Total Classes', _totalClasses, Icons.school_rounded, Colors.pinkAccent),
              ],
            ),
            const SizedBox(height: 28),

            // Two panels split section (Recent Uploads & Top Downloads)
            screenWidth > 1100
                ? Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(flex: 3, child: _buildRecentActivityFeed()),
                      const SizedBox(width: 24),
                      Expanded(flex: 2, child: _buildTopDownloadsFeed()),
                    ],
                  )
                : Column(
                    children: [
                      _buildRecentActivityFeed(),
                      const SizedBox(height: 24),
                      _buildTopDownloadsFeed(),
                    ],
                  ),
          ],
        ),
      ),
    );
  }

  Widget _buildStatCard(String label, int value, IconData icon, Color color) {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: kCardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kBorderColor, width: 1.5),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: color.withOpacity(0.12),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: color, size: 28),
          ),
          const SizedBox(width: 18),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Text(
                  '$value',
                  style: const TextStyle(
                    fontSize: 24,
                    fontWeight: FontWeight.w900,
                    color: kTextPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  label,
                  style: const TextStyle(
                    fontSize: 12,
                    color: kTextMuted,
                    fontWeight: FontWeight.bold,
                  ),
                ),
              ],
            ),
          )
        ],
      ),
    );
  }

  Widget _buildRecentActivityFeed() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: kCardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kBorderColor, width: 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Recent Upload Activity',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: kTextPrimary,
                ),
              ),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
                decoration: BoxDecoration(
                  color: kSurfaceColor,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Text(
                  'Last 10',
                  style: TextStyle(color: kTextMuted, fontSize: 11, fontWeight: FontWeight.bold),
                ),
              )
            ],
          ),
          const SizedBox(height: 16),
          if (_recentUploadedNotes.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 40.0),
              child: Center(
                child: Text('No upload activity yet.', style: TextStyle(color: kTextMuted)),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: _recentUploadedNotes.length,
              separatorBuilder: (_, __) => const Divider(height: 16),
              itemBuilder: (context, index) {
                final note = _recentUploadedNotes[index];
                final formattedDate = DateFormat('MMM dd, hh:mm a').format(note.createdAt);

                return Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                        color: FileTypeIcon.getColor(note.fileType).withOpacity(0.12),
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: FileTypeIcon(fileType: note.fileType, size: 18),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            note.title,
                            style: const TextStyle(
                              color: kTextPrimary,
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            'Uploaded by ${note.uploaderName} • ${note.className}',
                            style: const TextStyle(color: kTextMuted, fontSize: 11),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      formattedDate,
                      style: const TextStyle(color: kTextMuted, fontSize: 10),
                    )
                  ],
                );
              },
            )
        ],
      ),
    );
  }

  Widget _buildTopDownloadsFeed() {
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        color: kCardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: kBorderColor, width: 1.5),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Top 5 Saved Notes',
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.bold,
                  color: kTextPrimary,
                ),
              ),
              const Icon(Icons.star_rounded, color: kAmberColor, size: 20),
            ],
          ),
          const SizedBox(height: 16),
          if (_topDownloadedNotes.isEmpty)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 40.0),
              child: Center(
                child: Text('No notes downloaded yet.', style: TextStyle(color: kTextMuted)),
              ),
            )
          else
            ListView.separated(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: _topDownloadedNotes.length,
              separatorBuilder: (_, __) => const Divider(height: 16),
              itemBuilder: (context, index) {
                final note = _topDownloadedNotes[index];
                final rank = index + 1;

                return Row(
                  children: [
                    CircleAvatar(
                      radius: 12,
                      backgroundColor: rank == 1
                          ? kAmberColor.withOpacity(0.24)
                          : (rank == 2
                              ? kVioletColor.withOpacity(0.24)
                              : kSurfaceColor),
                      child: Text(
                        '$rank',
                        style: TextStyle(
                          color: rank == 1
                              ? kAmberColor
                              : (rank == 2 ? kVioletLight : kTextMuted),
                          fontSize: 11,
                          fontWeight: FontWeight.bold,
                        ),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            note.title,
                            style: const TextStyle(
                              color: kTextPrimary,
                              fontWeight: FontWeight.bold,
                              fontSize: 13,
                            ),
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          const SizedBox(height: 2),
                          Text(
                            note.subjectName,
                            style: const TextStyle(color: kVioletLight, fontSize: 11),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(width: 8),
                    Row(
                      children: [
                        const Icon(Icons.download_rounded, color: kTextMuted, size: 13),
                        const SizedBox(width: 2),
                        Text(
                          '${note.downloads}',
                          style: const TextStyle(
                            color: kTextPrimary,
                            fontWeight: FontWeight.bold,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    )
                  ],
                );
              },
            )
        ],
      ),
    );
  }

  // ==========================================
  // TAB 2: NOTES MANAGEMENT TAB
  // ==========================================
  Widget _buildNotesManagementTab(NotesProvider np) {
    // Implement Local Search and Class filtering in Admin panel
    List<NoteModel> results = np.allNotes;

    if (_selectedClassId.isNotEmpty) {
      results = results.where((note) => note.classId == _selectedClassId).toList();
    }

    if (_notesSearchController.text.trim().isNotEmpty) {
      final query = _notesSearchController.text.toLowerCase().trim();
      results = results.where((note) {
        return note.title.toLowerCase().contains(query) ||
            note.uploaderName.toLowerCase().contains(query) ||
            note.subjectName.toLowerCase().contains(query) ||
            note.className.toLowerCase().contains(query);
      }).toList();
    }

    return Padding(
      padding: const EdgeInsets.all(24.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'Manage Shared Reference Notes',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: kTextPrimary),
          ),
          const SizedBox(height: 18),

          // Filters Row
          Row(
            children: [
              // Search input
              Expanded(
                child: Container(
                  decoration: BoxDecoration(
                    color: kCardColor,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: kBorderColor, width: 1.5),
                  ),
                  child: TextField(
                    controller: _notesSearchController,
                    onChanged: (val) {
                      setState(() {});
                    },
                    style: const TextStyle(color: kTextPrimary, fontSize: 14.0),
                    decoration: InputDecoration(
                      hintText: 'Search notes, subjects, uploaders...',
                      hintStyle: const TextStyle(color: kTextMuted),
                      prefixIcon: const Icon(Icons.search_rounded, color: kTextMuted, size: 20),
                      suffixIcon: _notesSearchController.text.isNotEmpty
                          ? IconButton(
                              icon: const Icon(Icons.clear_rounded, color: kTextMuted),
                              onPressed: () {
                                _notesSearchController.clear();
                                setState(() {});
                              },
                            )
                          : null,
                      border: InputBorder.none,
                      enabledBorder: InputBorder.none,
                      focusedBorder: InputBorder.none,
                      contentPadding: const EdgeInsets.symmetric(vertical: 12.0),
                    ),
                  ),
                ),
              ),
              const SizedBox(width: 12),

              // Class Dropdown Filter
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                decoration: BoxDecoration(
                  color: kCardColor,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(color: kBorderColor, width: 1.5),
                ),
                child: DropdownButtonHideUnderline(
                  child: DropdownButton<String>(
                    value: _selectedClassId.isEmpty ? null : _selectedClassId,
                    hint: const Text('All Classes', style: TextStyle(color: kTextMuted, fontSize: 14)),
                    dropdownColor: kSurfaceColor,
                    style: const TextStyle(color: kTextPrimary, fontSize: 14),
                    icon: const Icon(Icons.arrow_drop_down_rounded, color: kTextMuted),
                    items: [
                      const DropdownMenuItem<String>(
                        value: '',
                        child: Text('All Classes'),
                      ),
                      ...np.classes.map((cls) {
                        return DropdownMenuItem<String>(
                          value: cls['classId'] as String,
                          child: Text(cls['name'] ?? ''),
                        );
                      }),
                    ],
                    onChanged: (val) {
                      setState(() {
                        _selectedClassId = val ?? '';
                      });
                    },
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),

          // Notes Table/List View
          Expanded(
            child: np.isLoading
                ? const Center(child: CircularProgressIndicator(color: kVioletColor))
                : results.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.search_off_rounded, size: 64, color: kTextMuted),
                            const SizedBox(height: 12),
                            const Text(
                              'No matching shared notes found',
                              style: TextStyle(color: kTextPrimary, fontWeight: FontWeight.bold, fontSize: 16),
                            ),
                          ],
                        ),
                      )
                    : ListView.separated(
                        physics: const BouncingScrollPhysics(),
                        itemCount: results.length,
                        separatorBuilder: (_, __) => const SizedBox(height: 10),
                        itemBuilder: (context, index) {
                          final note = results[index];
                          final formattedDate = DateFormat('MMM dd, yyyy').format(note.createdAt);

                          return Container(
                            padding: const EdgeInsets.all(16.0),
                            decoration: BoxDecoration(
                              color: kCardColor,
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: kBorderColor, width: 1.2),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(10),
                                  decoration: BoxDecoration(
                                    color: FileTypeIcon.getColor(note.fileType).withOpacity(0.12),
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: FileTypeIcon(fileType: note.fileType, size: 24),
                                ),
                                const SizedBox(width: 14),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment: CrossAxisAlignment.start,
                                    children: [
                                      Text(
                                        note.title,
                                        style: const TextStyle(
                                          color: kTextPrimary,
                                          fontWeight: FontWeight.bold,
                                          fontSize: 14,
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                      const SizedBox(height: 4),
                                      Row(
                                        children: [
                                          Text(
                                            'By ${note.uploaderName}',
                                            style: const TextStyle(color: kTextMuted, fontSize: 12),
                                          ),
                                          const SizedBox(width: 8),
                                          Container(
                                            width: 4,
                                            height: 4,
                                            decoration: const BoxDecoration(color: kTextMuted, shape: BoxShape.circle),
                                          ),
                                          const SizedBox(width: 8),
                                          Text(
                                            note.className,
                                            style: const TextStyle(color: kVioletLight, fontSize: 12, fontWeight: FontWeight.bold),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(width: 12),

                                // Stats / Downloads info
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    Row(
                                      children: [
                                        const Icon(Icons.download_rounded, size: 14, color: kTextMuted),
                                        const SizedBox(width: 3),
                                        Text(
                                          '${note.downloads}',
                                          style: const TextStyle(color: kTextPrimary, fontSize: 12, fontWeight: FontWeight.bold),
                                        ),
                                      ],
                                    ),
                                    const SizedBox(height: 4),
                                    Text(
                                      formattedDate,
                                      style: const TextStyle(color: kTextMuted, fontSize: 11),
                                    ),
                                  ],
                                ),
                                const SizedBox(width: 16),

                                // Delete Action Trigger
                                IconButton(
                                  icon: const Icon(Icons.delete_outline_rounded, color: Colors.redAccent, size: 22),
                                  tooltip: 'Delete Note',
                                  onPressed: () => _confirmDeleteNote(context, note, np),
                                ),
                              ],
                            ),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }

  void _confirmDeleteNote(BuildContext context, NoteModel note, NotesProvider np) {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          backgroundColor: kSurfaceColor,
          title: const Text('Delete Shared Note?', style: TextStyle(color: kTextPrimary, fontWeight: FontWeight.bold)),
          content: Text(
            'Are you sure you want to permanently delete "${note.title}"? This action cannot be undone and will delete the associated file from cloud storage.',
            style: const TextStyle(color: kTextMuted),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel', style: TextStyle(color: kTextMuted)),
            ),
            ElevatedButton(
              onPressed: () async {
                Navigator.pop(context);
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(content: Text('Deleting note file and metadata...')),
                );
                try {
                  await _adminService.deleteNote(note.id, note.fileURL);
                  await np.fetchNotes();
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Note deleted successfully!'), backgroundColor: Colors.green),
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Error deleting note: $e'), backgroundColor: Colors.redAccent),
                    );
                  }
                }
              },
              style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
              child: const Text('Delete Permanently'),
            ),
          ],
        );
      },
    );
  }

  // ==========================================
  // TAB 3: USERS MANAGEMENT TAB
  // ==========================================
  Widget _buildUsersManagementTab() {
    return Padding(
      padding: const EdgeInsets.all(24.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'University Student Registry',
            style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: kTextPrimary),
          ),
          const SizedBox(height: 18),

          Expanded(
            child: StreamBuilder<List<UserModel>>(
              stream: _adminService.getAllUsers(),
              builder: (context, snapshot) {
                if (snapshot.connectionState == ConnectionState.waiting) {
                  return const Center(child: CircularProgressIndicator(color: kVioletColor));
                }
                if (snapshot.hasError) {
                  return Center(child: Text('Error fetching users: ${snapshot.error}', style: const TextStyle(color: Colors.redAccent)));
                }

                final users = snapshot.data ?? [];
                if (users.isEmpty) {
                  return const Center(child: Text('No users found in the database.', style: TextStyle(color: kTextMuted)));
                }

                return ListView.separated(
                  physics: const BouncingScrollPhysics(),
                  itemCount: users.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (context, index) {
                    final user = users[index];
                    final joinDate = DateFormat('MMM dd, yyyy').format(user.createdAt);
                    final avatarInitials = user.name
                        .trim()
                        .split(' ')
                        .map((n) => n.isNotEmpty ? n[0] : '')
                        .take(2)
                        .join()
                        .toUpperCase();

                    return Container(
                      padding: const EdgeInsets.all(16.0),
                      decoration: BoxDecoration(
                        color: kCardColor,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(color: kBorderColor, width: 1.2),
                      ),
                      child: Row(
                        children: [
                          CircleAvatar(
                            radius: 20,
                            backgroundColor: kVioletColor.withOpacity(0.18),
                            child: Text(
                              avatarInitials.isNotEmpty ? avatarInitials : 'ST',
                              style: const TextStyle(
                                color: kVioletLight,
                                fontWeight: FontWeight.bold,
                                fontSize: 13,
                              ),
                            ),
                          ),
                          const SizedBox(width: 14),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Text(
                                      user.name,
                                      style: const TextStyle(
                                        color: kTextPrimary,
                                        fontWeight: FontWeight.bold,
                                        fontSize: 14,
                                      ),
                                    ),
                                    const SizedBox(width: 8),
                                    if (user.role == 'admin')
                                      Container(
                                        padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 2),
                                        decoration: BoxDecoration(
                                          color: Colors.redAccent.withOpacity(0.12),
                                          borderRadius: BorderRadius.circular(10),
                                        ),
                                        child: const Text('Admin', style: TextStyle(color: Colors.redAccent, fontSize: 9, fontWeight: FontWeight.bold)),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 3),
                                Text(
                                  '${user.email} • Joined $joinDate',
                                  style: const TextStyle(color: kTextMuted, fontSize: 12),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 12),

                          // Profile uploads summary
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.end,
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                                decoration: BoxDecoration(
                                  color: kSurfaceColor,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(color: kBorderColor),
                                ),
                                child: Text(
                                  '${user.totalUploads} uploads',
                                  style: const TextStyle(color: kVioletLight, fontSize: 11, fontWeight: FontWeight.bold),
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                'Class ID: ${user.classId}',
                                style: const TextStyle(color: kTextMuted, fontSize: 11),
                              ),
                            ],
                          ),
                          const SizedBox(width: 12),

                          // View Uploads profile trigger
                          IconButton(
                            icon: const Icon(Icons.visibility_outlined, color: kVioletLight, size: 22),
                            tooltip: 'View Uploads',
                            onPressed: () => _showUserUploadsSheet(context, user),
                          ),
                        ],
                      ),
                    );
                  },
                );
              },
            ),
          ),
        ],
      ),
    );
  }

  void _showUserUploadsSheet(BuildContext context, UserModel user) {
    showModalBottomSheet(
      context: context,
      backgroundColor: kSurfaceColor,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) {
        return Container(
          padding: const EdgeInsets.all(24.0),
          height: MediaQuery.of(context).size.height * 0.7,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Uploads by ${user.name}',
                          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.bold, color: kTextPrimary),
                        ),
                        Text(
                          '${user.email}',
                          style: const TextStyle(fontSize: 12, color: kTextMuted),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    icon: const Icon(Icons.close_rounded, color: kTextMuted),
                    onPressed: () => Navigator.pop(context),
                  ),
                ],
              ),
              const Divider(height: 24),
              Expanded(
                child: FutureBuilder<QuerySnapshot>(
                  future: FirebaseFirestore.instance
                      .collection('notes')
                      .where('uploaderUID', isEqualTo: user.uid)
                      .orderBy('createdAt', descending: true)
                      .get(),
                  builder: (context, snapshot) {
                    if (snapshot.connectionState == ConnectionState.waiting) {
                      return const Center(child: CircularProgressIndicator(color: kVioletColor));
                    }
                    if (snapshot.hasError) {
                      return Center(child: Text('Error loading user notes: ${snapshot.error}', style: const TextStyle(color: Colors.redAccent)));
                    }

                    final userNotes = snapshot.data?.docs.map((doc) => NoteModel.fromFirestore(doc)).toList() ?? [];
                    if (userNotes.isEmpty) {
                      return const Center(
                        child: Text(
                          'This student hasn\'t uploaded any reference notes yet.',
                          style: TextStyle(color: kTextMuted, fontSize: 13),
                        ),
                      );
                    }

                    return ListView.separated(
                      itemCount: userNotes.length,
                      separatorBuilder: (_, __) => const SizedBox(height: 10),
                      itemBuilder: (context, index) {
                        final note = userNotes[index];
                        final uploadDate = DateFormat('MMM dd, yyyy').format(note.createdAt);

                        return Container(
                          padding: const EdgeInsets.all(12),
                          decoration: BoxDecoration(
                            color: kCardColor,
                            borderRadius: BorderRadius.circular(10),
                            border: Border.all(color: kBorderColor),
                          ),
                          child: Row(
                            children: [
                              FileTypeIcon(fileType: note.fileType, size: 20),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      note.title,
                                      style: const TextStyle(color: kTextPrimary, fontWeight: FontWeight.bold, fontSize: 13),
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                    ),
                                    Text(
                                      '${note.subjectName} • $uploadDate',
                                      style: const TextStyle(color: kTextMuted, fontSize: 11),
                                    ),
                                  ],
                                ),
                              ),
                              const SizedBox(width: 8),
                              Row(
                                children: [
                                  const Icon(Icons.download_rounded, size: 12, color: kTextMuted),
                                  const SizedBox(width: 2),
                                  Text('${note.downloads}', style: const TextStyle(color: kTextMuted, fontSize: 11, fontWeight: FontWeight.bold)),
                                ],
                              )
                            ],
                          ),
                        );
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }

  // ==========================================
  // TAB 4: CLASSES & SUBJECTS TAB
  // ==========================================
  Widget _buildClassesTab(NotesProvider np) {
    return Padding(
      padding: const EdgeInsets.all(24.0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Class & Curriculum Hierarchy',
                style: TextStyle(fontSize: 22, fontWeight: FontWeight.bold, color: kTextPrimary),
              ),
              ElevatedButton.icon(
                onPressed: () => _showAddClassDialog(np),
                icon: const Icon(Icons.add_rounded, size: 18),
                label: const Text('Add Class', style: TextStyle(fontSize: 13)),
                style: ElevatedButton.styleFrom(
                  backgroundColor: kVioletColor,
                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
                ),
              ),
            ],
          ),
          const SizedBox(height: 18),

          Expanded(
            child: np.isLoading && np.classes.isEmpty
                ? const Center(child: CircularProgressIndicator(color: kVioletColor))
                : ListView.separated(
                    physics: const BouncingScrollPhysics(),
                    itemCount: np.classes.length,
                    separatorBuilder: (_, __) => const SizedBox(height: 14),
                    itemBuilder: (context, index) {
                      final cls = np.classes[index];
                      final classId = cls['classId'] as String;
                      final className = cls['name'] ?? '';

                      return Container(
                        padding: const EdgeInsets.all(20.0),
                        decoration: BoxDecoration(
                          color: kCardColor,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: kBorderColor, width: 1.5),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            // Class Title bar
                            Row(
                              mainAxisAlignment: MainAxisAlignment.spaceBetween,
                              children: [
                                Row(
                                  children: [
                                    const Icon(Icons.school_rounded, color: kVioletLight, size: 22),
                                    const SizedBox(width: 8),
                                    Text(
                                      className,
                                      style: const TextStyle(
                                        fontSize: 16,
                                        fontWeight: FontWeight.bold,
                                        color: kTextPrimary,
                                      ),
                                    ),
                                  ],
                                ),
                                Row(
                                  children: [
                                    TextButton.icon(
                                      onPressed: () => _showAddSubjectDialog(classId, className, np),
                                      icon: const Icon(Icons.add_box_rounded, size: 16),
                                      label: const Text('Add Subject', style: TextStyle(fontSize: 12)),
                                    ),
                                    const SizedBox(width: 8),
                                    IconButton(
                                      icon: const Icon(Icons.delete_outline_rounded, color: Colors.redAccent, size: 20),
                                      onPressed: () => _confirmDeleteClass(classId, className, np),
                                    )
                                  ],
                                )
                              ],
                            ),
                            const Divider(height: 20),

                            // Subjects belonging to class listing
                            FutureBuilder<QuerySnapshot>(
                              future: FirebaseFirestore.instance
                                  .collection('subjects')
                                  .where('classId', isEqualTo: classId)
                                  .get(),
                              builder: (context, snapshot) {
                                if (snapshot.connectionState == ConnectionState.waiting) {
                                  return const Align(
                                    alignment: Alignment.centerLeft,
                                    child: SizedBox(
                                      height: 20,
                                      width: 20,
                                      child: CircularProgressIndicator(strokeWidth: 2, color: kVioletColor),
                                    ),
                                  );
                                }

                                final subjects = snapshot.data?.docs ?? [];
                                if (subjects.isEmpty) {
                                  return const Text(
                                    'No subjects added to this class yet.',
                                    style: TextStyle(color: kTextMuted, fontSize: 12, fontStyle: FontStyle.italic),
                                  );
                                }

                                return Wrap(
                                  spacing: 8,
                                  runSpacing: 8,
                                  children: subjects.map((doc) {
                                    final subjectData = doc.data() as Map<String, dynamic>;
                                    final subjectName = subjectData['name'] ?? '';
                                    return Container(
                                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                                      decoration: BoxDecoration(
                                        color: kSurfaceColor,
                                        border: Border.all(color: kBorderColor),
                                        borderRadius: BorderRadius.circular(8),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          const Icon(Icons.library_books_rounded, size: 12, color: kTextMuted),
                                          const SizedBox(width: 6),
                                          Text(
                                            subjectName,
                                            style: const TextStyle(color: kTextPrimary, fontSize: 11),
                                          ),
                                          const SizedBox(width: 4),
                                          GestureDetector(
                                            onTap: () async {
                                              await doc.reference.delete();
                                              setState(() {});
                                            },
                                            child: const Icon(Icons.close_rounded, size: 12, color: Colors.redAccent),
                                          )
                                        ],
                                      ),
                                    );
                                  }).toList(),
                                );
                              },
                            )
                          ],
                        ),
                      );
                    },
                  ),
          )
        ],
      ),
    );
  }

  void _showAddClassDialog(NotesProvider np) {
    _classController.clear();
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          backgroundColor: kSurfaceColor,
          title: const Text('Add Academic Class', style: TextStyle(color: kTextPrimary, fontWeight: FontWeight.bold)),
          content: TextField(
            controller: _classController,
            decoration: const InputDecoration(
              labelText: 'Class Name',
              hintText: 'e.g. BCA 3rd Semester',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel', style: TextStyle(color: kTextMuted)),
            ),
            ElevatedButton(
              onPressed: () async {
                final name = _classController.text.trim();
                if (name.isEmpty) return;
                Navigator.pop(context);
                try {
                  await _adminService.addClass(name);
                  await np.fetchClasses();
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Class added successfully!'), backgroundColor: Colors.green),
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Error: $e'), backgroundColor: Colors.redAccent),
                    );
                  }
                }
              },
              child: const Text('Add Class'),
            )
          ],
        );
      },
    );
  }

  void _showAddSubjectDialog(String classId, String className, NotesProvider np) {
    _subjectController.clear();
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          backgroundColor: kSurfaceColor,
          title: Text(
            'Add Subject for $className',
            style: const TextStyle(color: kTextPrimary, fontWeight: FontWeight.bold, fontSize: 16),
          ),
          content: TextField(
            controller: _subjectController,
            decoration: const InputDecoration(
              labelText: 'Subject Name',
              hintText: 'e.g. Operating Systems',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel', style: TextStyle(color: kTextMuted)),
            ),
            ElevatedButton(
              onPressed: () async {
                final name = _subjectController.text.trim();
                if (name.isEmpty) return;
                Navigator.pop(context);
                try {
                  await _adminService.addSubject(name, classId);
                  setState(() {}); // Refresh local future builder
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Subject added successfully!'), backgroundColor: Colors.green),
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Error: $e'), backgroundColor: Colors.redAccent),
                    );
                  }
                }
              },
              child: const Text('Add Subject'),
            )
          ],
        );
      },
    );
  }

  void _confirmDeleteClass(String classId, String className, NotesProvider np) {
    showDialog(
      context: context,
      builder: (context) {
        return AlertDialog(
          backgroundColor: kSurfaceColor,
          title: const Text('Delete Class?', style: TextStyle(color: kTextPrimary, fontWeight: FontWeight.bold)),
          content: Text(
            'Are you sure you want to permanently delete "$className" and all its registered course subjects? This will NOT delete notes uploaded with this class label.',
            style: const TextStyle(color: kTextMuted),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel', style: TextStyle(color: kTextMuted)),
            ),
            ElevatedButton(
              onPressed: () async {
                Navigator.pop(context);
                try {
                  await _adminService.deleteClass(classId);
                  await np.fetchClasses();
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      const SnackBar(content: Text('Class and subjects deleted successfully!'), backgroundColor: Colors.green),
                    );
                  }
                } catch (e) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text('Error: $e'), backgroundColor: Colors.redAccent),
                    );
                  }
                }
              },
              style: ElevatedButton.styleFrom(backgroundColor: Colors.redAccent),
              child: const Text('Delete'),
            )
          ],
        );
      },
    );
  }
}
