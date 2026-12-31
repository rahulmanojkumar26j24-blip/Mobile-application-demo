import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

/// Soft cream safety notice reminding families that joining the platform
/// does not equal a background check.
class SafetyNotice extends StatelessWidget {
  const SafetyNotice({
    super.key,
    this.compact = false,
    this.onLearnMore,
  });

  final bool compact;
  final VoidCallback? onLearnMore;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Container(
      width: double.infinity,
      padding: EdgeInsets.all(compact ? 14 : 16),
      decoration: BoxDecoration(
        color: AppColors.cream,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AppColors.creamBorder),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: AppColors.accentSoft,
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(
              Icons.shield_outlined,
              color: AppColors.accent,
              size: 19,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Safety reminder for families',
                  style: textTheme.titleSmall?.copyWith(
                    color: AppColors.charcoal,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  'Joining the platform does not equal a background check. Please verify references, meet in a comfortable setting first, and trust your instincts before confirming support.',
                  style: textTheme.bodySmall?.copyWith(
                    color: AppColors.charcoal.withValues(alpha: 0.85),
                    fontSize: compact ? 12.5 : 13,
                    height: 1.45,
                  ),
                ),
                if (onLearnMore != null) ...[
                  const SizedBox(height: 8),
                  GestureDetector(
                    onTap: onLearnMore,
                    child: Text(
                      'Read our family safety tips →',
                      style: textTheme.bodySmall?.copyWith(
                        color: AppColors.accent,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }
}
