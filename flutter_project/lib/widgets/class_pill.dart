import 'package:flutter/material.dart';
import '../theme/app_theme.dart';

class ClassPill extends StatelessWidget {
  final String label;
  final bool isActive;
  final VoidCallback onTap;

  const ClassPill({
    super.key,
    required this.label,
    required this.isActive,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        margin: const EdgeInsets.only(right: 8.0),
        padding: const EdgeInsets.symmetric(horizontal: 16.0, vertical: 10.0),
        decoration: BoxDecoration(
          color: isActive ? kVioletColor.withOpacity(0.15) : kCardColor,
          borderRadius: BorderRadius.circular(30.0),
          border: Border.all(
            color: isActive ? kVioletColor : kBorderColor,
            width: 1.5,
          ),
          boxShadow: isActive
              ? [
                  BoxShadow(
                    color: kVioletColor.withOpacity(0.3),
                    blurRadius: 10,
                    offset: const Offset(0, 4),
                  )
                ]
              : [],
        ),
        child: AnimatedDefaultTextStyle(
          duration: const Duration(milliseconds: 200),
          style: TextStyle(
            color: isActive ? kVioletLight : kTextMuted,
            fontSize: 13.0,
            fontWeight: isActive ? FontWeight.bold : FontWeight.w500,
            fontFamily: 'Inter',
          ),
          child: Text(label),
        ),
      ),
    );
  }
}
