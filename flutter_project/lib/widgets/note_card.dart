import 'package:flutter/material.dart';
import 'package:intl/intl.dart';
import '../models/note_model.dart';
import '../theme/app_theme.dart';
import 'file_type_icon.dart';

class NoteCard extends StatefulWidget {
  final NoteModel note;
  final VoidCallback onTap;

  const NoteCard({
    super.key,
    required this.note,
    required this.onTap,
  });

  @override
  State<NoteCard> createState() => _NoteCardState();
}

class _NoteCardState extends State<NoteCard> {
  bool _isHovered = false;

  @override
  Widget build(BuildContext context) {
    final note = widget.note;
    final formattedDate = DateFormat('MMM dd, yyyy').format(note.createdAt);
    final isPopular = note.downloads > 100;

    return MouseRegion(
      onEnter: (_) => setState(() => _isHovered = true),
      onExit: (_) => setState(() => _isHovered = false),
      cursor: SystemMouseCursors.click,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        curve: Curves.easeOut,
        transform: Matrix4.translationValues(0, _isHovered ? -4.0 : 0.0, 0.0),
        child: Stack(
          children: [
            Container(
              decoration: BoxDecoration(
                color: kCardColor,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: _isHovered ? kVioletColor : kBorderColor,
                  width: _isHovered ? 1.5 : 1.0,
                ),
                boxShadow: _isHovered
                    ? [
                        BoxShadow(
                          color: kVioletColor.withOpacity(0.15),
                          blurRadius: 10,
                          offset: const Offset(0, 4),
                        )
                      ]
                    : [],
              ),
              child: InkWell(
                onTap: widget.onTap,
                borderRadius: BorderRadius.circular(12),
                child: Padding(
                  padding: const EdgeInsets.all(16.0),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Upper row: Icon and Badge
                      Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          // File Type Icon Container
                          Container(
                            padding: const EdgeInsets.all(8.0),
                            decoration: BoxDecoration(
                              color: FileTypeIcon.getColor(note.fileType).withOpacity(0.12),
                              borderRadius: BorderRadius.circular(10.0),
                            ),
                            child: FileTypeIcon(
                              fileType: note.fileType,
                              size: 26,
                            ),
                          ),
                          const SizedBox(width: 12),
                          
                          // Class badge & subject
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
                                  padding: const EdgeInsets.symmetric(horizontal: 10.0, vertical: 4.0),
                                  decoration: BoxDecoration(
                                    color: kSurfaceColor,
                                    border: Border.all(color: kBorderColor),
                                    borderRadius: BorderRadius.circular(16.0),
                                  ),
                                  child: Text(
                                    note.className,
                                    style: const TextStyle(
                                      color: kVioletLight,
                                      fontSize: 11,
                                      fontWeight: FontWeight.bold,
                                    ),
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  note.subjectName,
                                  style: const TextStyle(
                                    color: kTextMuted,
                                    fontSize: 12,
                                    fontWeight: FontWeight.w500,
                                  ),
                                  maxLines: 1,
                                  overflow: TextOverflow.ellipsis,
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 14),

                      // Title (Max 2 lines)
                      Text(
                        note.title,
                        style: const TextStyle(
                          color: kTextPrimary,
                          fontSize: 15,
                          fontWeight: FontWeight.bold,
                          height: 1.25,
                        ),
                        maxLines: 2,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const SizedBox(height: 4),

                      // Uploader Name
                      Text(
                        'Shared by: ${note.uploaderName}',
                        style: const TextStyle(
                          color: kTextMuted,
                          fontSize: 12,
                        ),
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                      ),
                      const Spacer(),

                      // Footer: Downloads count & upload date
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Row(
                            children: [
                              const Icon(
                                Icons.download_rounded,
                                size: 14,
                                color: kTextMuted,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                '${note.downloads} dl',
                                style: const TextStyle(
                                  color: kTextMuted,
                                  fontSize: 11,
                                  fontWeight: FontWeight.w600,
                                ),
                              ),
                              const SizedBox(width: 12),
                              const Icon(
                                Icons.remove_red_eye_outlined,
                                size: 14,
                                color: kTextMuted,
                              ),
                              const SizedBox(width: 4),
                              Text(
                                '${note.views} views',
                                style: const TextStyle(
                                  color: kTextMuted,
                                  fontSize: 11,
                                ),
                              ),
                            ],
                          ),
                          Text(
                            formattedDate,
                            style: const TextStyle(
                              color: kTextMuted,
                              fontSize: 11,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
            
            // Amber dot on top-right for popular notes (> 100 downloads)
            if (isPopular)
              Positioned(
                top: 10,
                right: 10,
                child: Container(
                  width: 10,
                  height: 10,
                  decoration: const BoxDecoration(
                    color: kAmberColor,
                    shape: BoxShape.circle,
                    boxShadow: [
                      BoxShadow(
                        color: kAmberColor,
                        blurRadius: 6,
                        spreadRadius: 2,
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
