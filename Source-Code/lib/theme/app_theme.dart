import 'package:material_ui/material_ui.dart';

/// Warm, welcoming design tokens for the app.
abstract final class AppColors {
  // Core surfaces & brand colors
  static const background = Color(0xFFFAF8F4); // Off-white background
  static const surface = Color(0xFFFFFFFF); // Clean rounded card surface
  static const cream = Color(0xFFF4EEE1); // Cream for gentle highlights & nav
  static const creamBorder = Color(0xFFE4DBC8); // Subtle cream border
  static const border = Color(0xFFE8E2D6); // Light card border

  // Brand & accent
  static const primary = Color(0xFF5B8A6B); // Soft green (main color)
  static const primaryDark = Color(0xFF3F6B4E);
  static const primarySoft = Color(0xFFE7F0EA);
  static const accent = Color(0xFFD97A3E); // Warm orange (accent)
  static const accentSoft = Color(0xFFFCEEE3);

  // Readable text
  static const charcoal = Color(0xFF2B2E2B); // Dark charcoal
  static const mutedText = Color(0xFF5F655F); // Soft secondary charcoal

  // Request status strip colors
  static const statusPending = Color(0xFFD4932A); // Amber
  static const statusPendingBg = Color(0xFFFBF3E4);

  static const statusActive = Color(0xFF5B8A6B); // Soft green
  static const statusActiveBg = Color(0xFFE8F2EB);

  static const statusCompleted = Color(0xFF6B7680); // Slate grey
  static const statusCompletedBg = Color(0xFFECEFF2);

  static const statusCancelled = Color(0xFFB85C5C); // Muted red
  static const statusCancelledBg = Color(0xFFF7EBEB);
}

abstract final class AppTheme {
  static const seed = AppColors.primary;

  static ThemeData get light {
    const colorScheme = ColorScheme(
      brightness: Brightness.light,
      primary: AppColors.primary,
      onPrimary: Colors.white,
      primaryContainer: AppColors.primarySoft,
      onPrimaryContainer: AppColors.primaryDark,
      secondary: AppColors.accent,
      onSecondary: Colors.white,
      secondaryContainer: AppColors.accentSoft,
      onSecondaryContainer: Color(0xFF7D3F16),
      tertiary: AppColors.cream,
      onTertiary: AppColors.charcoal,
      error: AppColors.statusCancelled,
      onError: Colors.white,
      surface: AppColors.surface,
      onSurface: AppColors.charcoal,
      onSurfaceVariant: AppColors.mutedText,
      outline: AppColors.border,
      outlineVariant: AppColors.creamBorder,
      surfaceContainerLowest: AppColors.surface,
      surfaceContainerLow: AppColors.background,
      surfaceContainer: AppColors.cream,
      surfaceContainerHigh: Color(0xFFEDE6D7),
      surfaceContainerHighest: Color(0xFFE5DCC9),
    );

    final baseText = ThemeData.light(useMaterial3: true).textTheme;
    final textTheme = baseText.copyWith(
      headlineLarge: baseText.headlineLarge?.copyWith(
        color: AppColors.charcoal,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.6,
        height: 1.2,
      ),
      headlineMedium: baseText.headlineMedium?.copyWith(
        color: AppColors.charcoal,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.4,
        height: 1.25,
      ),
      headlineSmall: baseText.headlineSmall?.copyWith(
        color: AppColors.charcoal,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.2,
        height: 1.3,
      ),
      titleLarge: baseText.titleLarge?.copyWith(
        color: AppColors.charcoal,
        fontWeight: FontWeight.w700,
        letterSpacing: -0.2,
        height: 1.3,
      ),
      titleMedium: baseText.titleMedium?.copyWith(
        color: AppColors.charcoal,
        fontWeight: FontWeight.w600,
        height: 1.35,
      ),
      titleSmall: baseText.titleSmall?.copyWith(
        color: AppColors.charcoal,
        fontWeight: FontWeight.w600,
        height: 1.35,
      ),
      bodyLarge: baseText.bodyLarge?.copyWith(
        color: AppColors.charcoal,
        fontSize: 16,
        height: 1.5,
      ),
      bodyMedium: baseText.bodyMedium?.copyWith(
        color: AppColors.charcoal,
        fontSize: 14.5,
        height: 1.48,
      ),
      bodySmall: baseText.bodySmall?.copyWith(
        color: AppColors.mutedText,
        fontSize: 12.5,
        height: 1.4,
      ),
      labelLarge: baseText.labelLarge?.copyWith(
        fontWeight: FontWeight.w600,
        letterSpacing: 0.1,
      ),
    );

    return ThemeData(
      useMaterial3: true,
      colorScheme: colorScheme,
      scaffoldBackgroundColor: AppColors.background,
      textTheme: textTheme,
      cardTheme: CardThemeData(
        elevation: 0,
        color: AppColors.surface,
        surfaceTintColor: Colors.transparent,
        margin: EdgeInsets.zero,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(18),
          side: const BorderSide(color: AppColors.border),
        ),
      ),
      appBarTheme: const AppBarTheme(
        elevation: 0,
        scrolledUnderElevation: 0,
        backgroundColor: AppColors.cream,
        foregroundColor: AppColors.charcoal,
        surfaceTintColor: Colors.transparent,
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          elevation: 0,
          backgroundColor: AppColors.primary,
          foregroundColor: Colors.white,
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 13),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.charcoal,
          side: const BorderSide(color: AppColors.creamBorder),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(14),
          ),
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: AppColors.surface,
        selectedColor: AppColors.primarySoft,
        side: const BorderSide(color: AppColors.border),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(999),
        ),
        labelStyle: const TextStyle(
          color: AppColors.charcoal,
          fontWeight: FontWeight.w600,
          fontSize: 13,
        ),
      ),
      navigationBarTheme: NavigationBarThemeData(
        elevation: 0,
        backgroundColor: AppColors.cream,
        indicatorColor: AppColors.primarySoft,
        surfaceTintColor: Colors.transparent,
        labelTextStyle: WidgetStateProperty.resolveWith((states) {
          final isSelected = states.contains(WidgetState.selected);
          return TextStyle(
            fontSize: 12,
            fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
            color: isSelected ? AppColors.primaryDark : AppColors.mutedText,
          );
        }),
        iconTheme: WidgetStateProperty.resolveWith((states) {
          final isSelected = states.contains(WidgetState.selected);
          return IconThemeData(
            color: isSelected ? AppColors.primaryDark : AppColors.mutedText,
            size: 22,
          );
        }),
      ),
      dividerTheme: const DividerThemeData(
        color: AppColors.creamBorder,
        thickness: 1,
      ),
    );
  }

  static ThemeData get dark => light;
}
