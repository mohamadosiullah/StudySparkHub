import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import '../providers/auth_provider.dart';
import '../providers/notes_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/note_card.dart';
import '../widgets/class_pill.dart';
import '../widgets/shimmer_loader.dart';
import 'browse_screen.dart';
import 'upload_note_screen.dart';
import 'profile_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _currentIndex = 0;
  final TextEditingController _searchController = TextEditingController();

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final np = Provider.of<NotesProvider>(context, listen: false);
      np.fetchClasses().then((_) {
        np.fetchNotes();
      });
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    // Scaffold with persistent bottom navigation bar
    return Scaffold(
      backgroundColor: kBgColor,
      body: IndexedStack(
        index: _currentIndex,
        children: [
          _buildHomeTabContent(), // Tab 0: Home dashboard
          const BrowseScreen(showHeader: false), // Tab 1: Browse Notes
          const UploadNoteScreen(showBackButton: false), // Tab 2: Upload Notes
          const ProfileScreen(showBackButton: false), // Tab 3: My Profile
        ],
      ),
      bottomNavigationBar: BottomNavigationBar(
        currentIndex: _currentIndex,
        onTap: (index) {
          setState(() {
            _currentIndex = index;
          });
        },
        type: BottomNavigationBarType.fixed,
        backgroundColor: kSurfaceColor,
        selectedItemColor: kVioletColor,
        unselectedItemColor: kTextMuted,
        selectedLabelStyle: const TextStyle(fontWeight: FontWeight.bold, fontSize: 12),
        unselectedLabelStyle: const TextStyle(fontSize: 11),
        items: const [
          BottomNavigationBarItem(
            icon: Icon(Icons.home_rounded),
            activeIcon: Icon(Icons.home_rounded, color: kVioletColor),
            label: 'Home',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.search_rounded),
            activeIcon: Icon(Icons.search_rounded, color: kVioletColor),
            label: 'Browse',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.upload_rounded),
            activeIcon: Icon(Icons.upload_rounded, color: kVioletColor),
            label: 'Upload',
          ),
          BottomNavigationBarItem(
            icon: Icon(Icons.person_rounded),
            activeIcon: Icon(Icons.person_rounded, color: kVioletColor),
            label: 'Profile',
          ),
        ],
      ),
    );
  }

  Widget _buildHomeTabContent() {
    final auth = Provider.of<AuthProvider>(context);
    final np = Provider.of<NotesProvider>(context);

    final String studentName = auth.userData?['name'] ?? 'Student';
    final String welcomeGreeting = 'Hello, ${studentName.split(' ')[0]}';

    final String avatarInitials = studentName
        .trim()
        .split(' ')
        .map((n) => n.isNotEmpty ? n[0] : '')
        .take(2)
        .join()
        .toUpperCase();

    // Responsive width configurations
    final double screenWidth = MediaQuery.of(context).size.width;
    final int crossAxisCount = screenWidth > 900 ? 3 : (screenWidth > 600 ? 2 : 1);
    final double gridRatio = screenWidth > 600 ? 1.4 : 1.5;

    return SafeArea(
      child: RefreshIndicator(
        onRefresh: () async {
          await np.refresh();
          _searchController.clear();
        },
        color: kVioletColor,
        backgroundColor: kSurfaceColor,
        child: SingleChildScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: const EdgeInsets.all(24.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // 1. Top Bar Section
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  // StudySpark Brand Logo
                  const Row(
                    children: [
                      Icon(
                        Icons.bolt_rounded,
                        color: kAmberColor,
                        size: 30,
                      ),
                      SizedBox(width: 4),
                      Text(
                        'StudySpark',
                        style: TextStyle(
                          fontSize: 22,
                          fontWeight: FontWeight.bold,
                          color: kTextPrimary,
                          letterSpacing: -0.5,
                        ),
                      ),
                    ],
                  ),
                  
                  // Avatar with user initials
                  GestureDetector(
                    onTap: () {
                      setState(() {
                        _currentIndex = 3; // Navigate to Profile tab
                      });
                    },
                    child: Container(
                      decoration: BoxDecoration(
                        shape: BoxShape.circle,
                        border: Border.all(color: kVioletColor, width: 2),
                        boxShadow: [
                          BoxShadow(
                            color: kVioletColor.withOpacity(0.3),
                            blurRadius: 10,
                            spreadRadius: 1,
                          )
                        ],
                      ),
                      child: CircleAvatar(
                        radius: 20,
                        backgroundColor: kCardColor,
                        child: Text(
                          avatarInitials.isNotEmpty ? avatarInitials : 'ST',
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.bold,
                            color: kVioletLight,
                          ),
                        ),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 28),

              // 2. Hero Section
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          welcomeGreeting,
                          style: const TextStyle(
                            color: kTextMuted,
                            fontSize: 14,
                            fontWeight: FontWeight.bold,
                          ),
                        ),
                        const SizedBox(height: 4),
                        const Text(
                          'Find notes for\nany class',
                          style: TextStyle(
                            color: kTextPrimary,
                            fontSize: 28,
                            fontWeight: FontWeight.w900,
                            height: 1.15,
                            letterSpacing: -0.8,
                          ),
                        ),
                      ],
                    ),
                  ),
                  
                  // "Upload Note" Primary Button
                  ElevatedButton.icon(
                    onPressed: () {
                      setState(() {
                        _currentIndex = 2; // Jump to upload tab
                      });
                    },
                    icon: const Icon(Icons.add_rounded, size: 18),
                    label: const Text('Upload note'),
                    style: ElevatedButton.styleFrom(
                      backgroundColor: kVioletColor,
                      padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(30),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),

              // 3. Search Bar
              Container(
                decoration: BoxDecoration(
                  color: kCardColor,
                  borderRadius: BorderRadius.circular(16.0),
                  border: Border.all(color: kBorderColor, width: 1.5),
                ),
                child: TextField(
                  controller: _searchController,
                  onChanged: (val) {
                    np.search(val);
                  },
                  style: const TextStyle(color: kTextPrimary, fontSize: 15.0),
                  decoration: InputDecoration(
                    hintText: 'Search notes, subjects...',
                    hintStyle: const TextStyle(color: kTextMuted),
                    prefixIcon: const Icon(Icons.search_rounded, color: kTextMuted, size: 22),
                    suffixIcon: _searchController.text.isNotEmpty
                        ? IconButton(
                            icon: const Icon(Icons.clear_rounded, color: kTextMuted),
                            onPressed: () {
                              _searchController.clear();
                              np.search('');
                            },
                          )
                        : null,
                    border: InputBorder.none,
                    enabledBorder: InputBorder.none,
                    focusedBorder: InputBorder.none,
                    contentPadding: const EdgeInsets.symmetric(vertical: 14.0),
                  ),
                ),
              ),
              const SizedBox(height: 24),

              // 4. Horizontal class filter slider
              const Text(
                'FILTER BY CLASS',
                style: TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.bold,
                  color: kTextMuted,
                  letterSpacing: 0.5,
                ),
              ),
              const SizedBox(height: 10),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                physics: const BouncingScrollPhysics(),
                child: Row(
                  children: [
                    ClassPill(
                      label: 'All classes',
                      isActive: np.selectedClassId == null || np.selectedClassId!.isEmpty,
                      onTap: () {
                        np.filterByClass(null);
                      },
                    ),
                    ...np.classes.map((cls) {
                      final String cid = cls['classId'] ?? '';
                      final String name = cls['name'] ?? '';
                      return ClassPill(
                        label: name,
                        isActive: np.selectedClassId == cid,
                        onTap: () {
                          np.filterByClass(cid);
                        },
                      );
                    }),
                  ],
                ),
              ),
              const SizedBox(height: 28),

              // 5. Recent Uploads Grid View
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  const Text(
                    'Recent uploads',
                    style: TextStyle(
                      color: kTextPrimary,
                      fontSize: 18,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                  if (_searchController.text.isNotEmpty || np.selectedClassId != null)
                    Text(
                      'Found ${np.filteredNotes.length}',
                      style: const TextStyle(color: kVioletLight, fontSize: 12, fontWeight: FontWeight.bold),
                    ),
                ],
              ),
              const SizedBox(height: 16),

              // Grid List of NoteCards with Shimmer loading support
              if (np.isLoading)
                const ShimmerLoader(itemCount: 4)
              else if (np.filteredNotes.isEmpty)
                _buildEmptyState()
              else
                GridView.builder(
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                    crossAxisCount: crossAxisCount,
                    mainAxisSpacing: 16,
                    crossAxisSpacing: 16,
                    childAspectRatio: gridRatio,
                  ),
                  itemCount: np.filteredNotes.length,
                  itemBuilder: (context, index) {
                    final note = np.filteredNotes[index];
                    return NoteCard(
                      note: note,
                      onTap: () {
                        context.push('/note-detail/${note.id}');
                      },
                    );
                  },
                ),
            ],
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
            size: 64,
            color: kTextMuted,
          ),
          const SizedBox(height: 16),
          const Text(
            'No notes yet. Be the first to upload!',
            style: TextStyle(
              color: kTextPrimary,
              fontSize: 15,
              fontWeight: FontWeight.bold,
            ),
            textAlign: Center,
          ),
          const SizedBox(height: 6),
          const Text(
            'Share class reference files directly in StudySpark.',
            style: TextStyle(color: kTextMuted, fontSize: 12),
            textAlign: Center,
          ),
          const SizedBox(height: 20),
          ElevatedButton.icon(
            onPressed: () {
              setState(() {
                _currentIndex = 2; // Open upload note tab
              });
            },
            icon: const Icon(Icons.upload_rounded, size: 16),
            label: const Text('Share First Note'),
            style: ElevatedButton.styleFrom(
              backgroundColor: kVioletColor,
            ),
          )
        ],
      ),
    );
  }
}
