import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class FileTypeIcon extends StatelessWidget {
  final String fileType;
  final double size;

  const FileTypeIcon({
    super.key,
    required this.fileType,
    this.size = 24.0,
  });

  static IconData getIconData(String fileType) {
    switch (fileType.toLowerCase()) {
      case 'pdf':
        return Icons.picture_as_pdf_rounded;
      case 'image':
      case 'jpg':
      case 'png':
      case 'jpeg':
        return Icons.image_rounded;
      case 'doc':
      case 'docx':
        return Icons.article_rounded;
      default:
        return Icons.insert_drive_file_rounded;
    }
  }

  static Color getColor(String fileType) {
    switch (fileType.toLowerCase()) {
      case 'pdf':
        return kVioletColor; // Violet for PDF
      case 'image':
      case 'jpg':
      case 'png':
      case 'jpeg':
        return Colors.tealAccent; // Teal for Images
      case 'doc':
      case 'docx':
        return kAmberColor; // Amber for Docs
      default:
        return kVioletLight;
    }
  }

  @override
  Widget build(BuildContext context) {
    final IconData iconData = getIconData(fileType);
    final Color color = getColor(fileType);

    return Icon(
      iconData,
      color: color,
      size: size,
    );
  }
}
