import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// Design tokens extracted from Figma "01. Design System" (node 3:12)
/// and "02. Authentication" (node 17:73).
class AppColors {
  // Brand / action
  static const Color actionDefault = Color(0xFF245CDA);
  static const Color actionHover = Color(0xFF1D4BB5);
  static const Color actionPressed = Color(0xFF193D8E);
  static const Color actionSubtle = Color(0xFFEFF5FF);
  static const Color actionFocus = Color(0xFFDBEAFE);

  // Neutrals
  static const Color white = Color(0xFFFFFFFF);
  static const Color neutralSubtle = Color(0xFFEEF2F6);
  static const Color borderDefault = Color(0xFFD8E0EB);
  static const Color borderStrong = Color(0xFF8B9AB0);
  static const Color textSecondary = Color(0xFF52627A);
  static const Color textPrimary = Color(0xFF142238);
  static const Color editorialPanel = Color(0xFF142238); // neutral/950
  static const Color canvas = Color(0xFFF7F9FC); // surface/canvas

  // Feedback
  static const Color danger = Color(0xFFB52A36);
  static const Color dangerSubtle = Color(0xFFFFF0F0);
  static const Color success = Color(0xFF176A45);
  static const Color successSubtle = Color(0xFFEAF7F0);

  // Radius / spacing (8px grid)
  static const double radius = 8;
}

class AppTextStyles {
  static TextStyle get display => GoogleFonts.inter(
        fontSize: 48,
        height: 56 / 48,
        fontWeight: FontWeight.w600,
        color: AppColors.textPrimary,
      );

  static TextStyle get heading1 => GoogleFonts.inter(
        fontSize: 32,
        height: 40 / 32,
        fontWeight: FontWeight.w600,
        color: AppColors.textPrimary,
      );

  static TextStyle get heading2 => GoogleFonts.inter(
        fontSize: 24,
        height: 32 / 24,
        fontWeight: FontWeight.w600,
        color: AppColors.textPrimary,
      );

  static TextStyle get heading3 => GoogleFonts.inter(
        fontSize: 20,
        height: 32 / 20,
        fontWeight: FontWeight.w600,
        color: AppColors.textPrimary,
      );

  static TextStyle get body => GoogleFonts.inter(
        fontSize: 16,
        height: 24 / 16,
        fontWeight: FontWeight.w400,
        color: AppColors.textPrimary,
      );

  static TextStyle get bodyStrong => GoogleFonts.inter(
        fontSize: 16,
        height: 24 / 16,
        fontWeight: FontWeight.w600,
        color: AppColors.textPrimary,
      );

  static TextStyle get label => GoogleFonts.inter(
        fontSize: 14,
        height: 24 / 14,
        fontWeight: FontWeight.w500,
        color: AppColors.textPrimary,
      );

  static TextStyle get caption => GoogleFonts.inter(
        fontSize: 12,
        height: 16 / 12,
        fontWeight: FontWeight.w400,
        color: AppColors.textSecondary,
      );

  static TextStyle get overline => GoogleFonts.inter(
        fontSize: 12,
        height: 16 / 12,
        fontWeight: FontWeight.w600,
        color: AppColors.actionDefault,
        letterSpacing: 0,
      );
}

ThemeData appTheme() {
  return ThemeData(
    useMaterial3: true,
    scaffoldBackgroundColor: AppColors.white,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AppColors.actionDefault,
      primary: AppColors.actionDefault,
      surface: AppColors.white,
    ),
    splashFactory: InkSparkle.splashFactory,
  );
}
