import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import '../models/note_model.dart';
import '../providers/notes_provider.dart';
import '../theme/app_theme.dart';
import '../widgets/class_pill.dart';
import '../widgets/file_type_icon.dart';
import '../widgets/shimmer_loader.dart';

class BrowseScreen extends StatefulWidget {
  final bool showHeader;

  const BrowseScreen({
    super.key,
    this.showHeader = false,
  });

  @override
  State<BrowseScreen> createState() => _BrowseScreenState();
}

class _BrowseScreenState extends State<BrowseScreen> {
  final TextEditingController _searchController = TextEditingController();
  String _selectedSort = 'Newest'; // 'Newest', 'Most downloaded', 'By subject'

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final np = Provider.of<NotesProvider>(context, listen: false);
      _searchController.text = np.searchQuery;
      np.fetchClasses().then((_) => np.fetchNotes());
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  List<NoteModel> _getSortedAndFilteredNotes(List<NoteModel> list) {
    List<NoteModel> sortedList = List.from(list);
    
    if (_selectedSort == 'Newest') {
      sortedList.sort((a, b) => b.createdAt.compareTo(a.createdAt));
    } else if (_selectedSort == 'Most downloaded') {
      sortedList.sort((a, b) => b.downloads.compareTo(a.downloads));
    } else if (_selectedSort == 'By subject') {
      sortedList.sort((a, b) => a.subjectName.toLowerCase().compareTo(b.subjectName.toLowerCase()));
    }
    
    return sortedList;
  }

  @override
  Widget build(BuildContext context) {
    final np = Provider.of<NotesProvider>(context);
    final sortedNotes = _getSortedAndFilteredNotes(np.filteredNotes);

    return Scaffold(
      backgroundColor: kBgColor,
      appBar: widget.showHeader
          ? AppBar(
              backgroundColor: kSurfaceColor,
              elevation: 0,
              title: const Text(
                'Browse Notes Library',
                style: TextStyle(fontWeight: FontWeight.bold, color: kTextPrimary),
              ),
              leading: IconButton(
                icon: const Icon(Icons.arrow_back),
                onPressed: () => context.go('/home'),
              ),
            )
          : null,
      body: SafeArea(
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 24.0, vertical: 16.0),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Search Input Bar
              Container(
                decoration: BoxDecoration(
                  color: kCardColor,
                  borderRadius: BorderRadius.circular(30.0),
                  border: Border.all(color: kBorderColor, width: 1.5),
                ),
                child: TextField(
                  controller: _searchController,
                  onChanged: (val) {
                    np.search(val);
                  },
                  style: const TextStyle(color: kTextPrimary, fontSize: 15.0),
                  decoration: InputDecoration(
                    hintText: 'Search notes, subjects, uploaders...',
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
              const SizedBox(height: 18),

              // Class Filter Pills Row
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
              const SizedBox(height: 18),

              // Sort Section Row
              Row(
                children: [
                  const Text(
                    'Sort by: ',
                    style: TextStyle(color: kTextMuted, fontWeight: FontWeight.bold, fontSize: 13),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: SingleChildScrollView(
                      scrollDirection: Axis.horizontal,
                      child: Row(
                        children: ['Newest', 'Most downloaded', 'By subject'].map((sortType) {
                          final bool isSelected = _selectedSort == sortType;
                          return Padding(
                            padding: const EdgeInsets.only(right: 8.0),
                            child: ChoiceChip(
                              label: Text(
                                sortType,
                                style: TextStyle(
                                  color: isSelected ? kTextPrimary : kTextMuted,
                                  fontSize: 12,
                                  fontWeight: isSelected ? FontWeight.bold : FontWeight.normal,
                                ),
                              ),
                              selected: isSelected,
                              onSelected: (selected) {
                                if (selected) {
                                  setState(() {
                                    _selectedSort = sortType;
                                  });
                                }
                              },
                              selectedColor: kVioletColor.withOpacity(0.3),
                              backgroundColor: kSurfaceColor,
                              side: BorderSide(
                                color: isSelected ? kVioletColor : kBorderColor,
                                width: 1,
                              ),
                              showCheckmark: false,
                            ),
                          );
                        }).toList(),
                      ),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 16),

              // Notes List / Results View
              Expanded(
                child: np.isLoading
                    ? const Center(child: CircularProgressIndicator(color: kVioletColor))
                    : sortedNotes.isEmpty
                        ? _buildEmptyState()
                        : ListView.separated(
                            physics: const BouncingScrollPhysics(),
                            itemCount: sortedNotes.length,
                            separatorBuilder: (_, __) => const SizedBox(height: 10),
                            itemBuilder: (context, index) {
                              final note = sortedNotes[index];
                              return _buildBrowseListRow(context, note);
                            },
                          ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildBrowseListRow(BuildContext context, NoteModel note) {
    final formattedDate = DateFormat('MMM dd, yyyy').format(note.createdAt);

    return InkWell(
      onTap: () {
        context.push('/note-detail/${note.id}');
      },
      borderRadius: BorderRadius.circular(12),
      child: Container(
        padding: const EdgeInsets.all(14.0),
        decoration: BoxDecoration(
          color: kCardColor,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(color: kBorderColor, width: 1),
        ),
        child: Row(
          children: [
            // File type Icon
            Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: FileTypeIcon.getColor(note.fileType).withOpacity(0.12),
                borderRadius: BorderRadius.circular(10),
              ),
              child: FileTypeIcon(fileType: note.fileType, size: 28),
            ),
            const SizedBox(width: 14),

            // Note title and info
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    note.title,
                    style: const TextStyle(
                      color: kTextPrimary,
                      fontWeight: FontWeight.bold,
                      fontSize: 15,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                  const SizedBox(height: 4),
                  Row(
                    children: [
                      Text(
                        note.uploaderName,
                        style: const TextStyle(color: kTextMuted, fontSize: 12),
                      ),
                      const SizedBox(width: 8),
                      Container(
                        width: 4,
                        height: 4,
                        decoration: const BoxDecoration(
                          color: kTextMuted,
                          shape: BoxShape.circle,
                        ),
                      ),
                      const SizedBox(width: 8),
                      Text(
                        note.subjectName,
                        style: const TextStyle(color: kVioletLight, fontSize: 12, fontWeight: FontWeight.bold),
                      ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: 12),

            // Right Info: badge & downloads count
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                  decoration: BoxDecoration(
                    color: kSurfaceColor,
                    border: Border.all(color: kBorderColor),
                    borderRadius: BorderRadius.circular(12),
                  ),
                  child: Text(
                    note.className,
                    style: const TextStyle(color: kTextMuted, fontSize: 10, fontWeight: FontWeight.bold),
                  ),
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    const Icon(Icons.download_rounded, size: 12, color: kTextMuted),
                    const SizedBox(width: 2),
                    Text(
                      '${note.downloads}',
                      style: const TextStyle(color: kTextMuted, fontSize: 11, fontWeight: FontWeight.bold),
                    ),
                    const SizedBox(width: 8),
                    Text(
                      formattedDate,
                      style: const TextStyle(color: kTextMuted, fontSize: 11),
                    ),
                  ],
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.manage_search_rounded, size: 72, color: kTextMuted),
          const SizedBox(height: 16),
          const Text(
            'No matching notes found',
            style: TextStyle(color: kTextPrimary, fontSize: 18, fontWeight: FontWeight.bold),
          ),
          const SizedBox(height: 6),
          const Text(
            'Try adjusting your search queries or category filters.',
            style: TextStyle(color: kTextMuted, fontSize: 13),
            textAlign: Center,
          ),
        ],
      ),
    );
  }
}
