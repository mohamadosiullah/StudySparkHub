import 'package:flutter/material';

// Colors
const Color kBgColor = Color(0xFF0F0E1A);
const Color kSurfaceColor = Color(0xFF1A1830);
const Color kCardColor = Color(0xFF221F38);
const Color kBorderColor = Color(0xFF2E2A4A);
const Color kVioletColor = Color(0xFF7F77DD);
const Color kVioletLight = Color(0xFFAFA9EC);
const Color kAmberColor = Color(0xFFEF9F27);
const Color kTextPrimary = Color(0xFFE8E6F0);
const Color kTextMuted = Color(0xFF8884AA);

class AppTheme {
  static ThemeData get darkTheme {
    return ThemeData(
      useMaterial3: true,
      brightness: Brightness.dark,
      scaffoldBackgroundColor: kBgColor,
      primaryColor: kVioletColor,
      colorScheme: const ColorScheme.dark(
        primary: kVioletColor,
        secondary: kVioletLight,
        surface: kSurfaceColor,
        error: Colors.redAccent,
        onPrimary: Colors.white,
        onSecondary: kBgColor,
        onSurface: kTextPrimary,
      ),
      cardTheme: const CardTheme(
        color: kCardColor,
        elevation: 0,
        shape: RoundedRectangleBorder(
          side: BorderSide(color: kBorderColor, width: 1),
          borderRadius: BorderRadius.all(Radius.circular(12)),
        ),
      ),
      dividerTheme: const DividerThemeData(
        color: kBorderColor,
        thickness: 1,
      ),
      textTheme: const TextTheme(
        displayLarge: TextStyle(
          color: kTextPrimary,
          fontSize: 32,
          fontWeight: FontWeight.bold,
          letterSpacing: -0.5,
        ),
        headlineMedium: TextStyle(
          color: kTextPrimary,
          fontSize: 24,
          fontWeight: FontWeight.semibold,
          letterSpacing: -0.2,
        ),
        titleLarge: TextStyle(
          color: kTextPrimary,
          fontSize: 18,
          fontWeight: FontWeight.w600,
        ),
        bodyLarge: TextStyle(
          color: kTextPrimary,
          fontSize: 16,
          fontWeight: FontWeight.normal,
        ),
        bodyMedium: TextStyle(
          color: kTextMuted,
          fontSize: 14,
          fontWeight: FontWeight.normal,
        ),
        labelLarge: TextStyle(
          color: kVioletLight,
          fontSize: 14,
          fontWeight: FontWeight.bold,
        ),
      ),
      inputDecorationTheme: const InputDecorationTheme(
        filled: true,
        fillColor: kSurfaceColor,
        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 16),
        border: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(10)),
          borderSide: BorderSide(color: kBorderColor, width: 1),
        ),
        enabledBorder: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(10)),
          borderSide: BorderSide(color: kBorderColor, width: 1),
        ),
        focusedBorder: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(10)),
          borderSide: BorderSide(color: kVioletColor, width: 1.5),
        ),
        errorBorder: OutlineInputBorder(
          borderRadius: BorderRadius.all(Radius.circular(10)),
          borderSide: BorderSide(color: Colors.redAccent, width: 1),
        ),
        labelStyle: TextStyle(color: kTextMuted),
        hintStyle: TextStyle(color: kTextMuted),
      ),
      elevatedButtonTheme: ElevatedButtonThemeData(
        style: ElevatedButton.styleFrom(
          backgroundColor: kVioletColor,
          foregroundColor: Colors.white,
          elevation: 0,
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
          textStyle: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.bold,
            letterSpacing: 0.5,
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: kTextPrimary,
          side: const BorderSide(color: kBorderColor, width: 1),
          padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 16),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(10),
          ),
          textStyle: const TextStyle(
            fontSize: 16,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: kVioletLight,
          textStyle: const TextStyle(
            fontSize: 14,
            fontWeight: FontWeight.w600,
          ),
        ),
      ),
    );
  }
}
