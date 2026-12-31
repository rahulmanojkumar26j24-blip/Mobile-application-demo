import 'package:material_ui/material_ui.dart';

import '../theme/app_theme.dart';

/// Sticky, lightly tinted cream navigation bar with a simple leaf logo and notification bell.
class StickyTopNav extends StatelessWidget {
  const StickyTopNav({
    super.key,
    required this.onNotificationTap,
    this.unreadCount = 2,
    this.title = 'LeafCare',
    this.subtitle = 'Neighborhood family support',
  });

  final VoidCallback onNotificationTap;
  final int unreadCount;
  final String title;
  final String subtitle;

  @override
  Widget build(BuildContext context) {
    final textTheme = Theme.of(context).textTheme;

    return Material(
      color: AppColors.cream.withValues(alpha: 0.96),
      child: Container(
        decoration: const BoxDecoration(
          border: Border(
            bottom: BorderSide(color: AppColors.creamBorder),
          ),
        ),
        child: SafeArea(
          bottom: false,
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 12),
            child: Row(
              children: [
                const _LeafLogo(),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(
                        title,
                        style: textTheme.titleMedium?.copyWith(
                          color: AppColors.charcoal,
                          fontWeight: FontWeight.w800,
                          letterSpacing: -0.3,
                        ),
                      ),
                      Text(
                        subtitle,
                        style: textTheme.bodySmall?.copyWith(
                          color: AppColors.mutedText,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
                _NotificationBellButton(
                  unreadCount: unreadCount,
                  onPressed: onNotificationTap,
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _LeafLogo extends StatelessWidget {
  const _LeafLogo();

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 40,
      height: 40,
      decoration: BoxDecoration(
        color: AppColors.primarySoft,
        borderRadius: BorderRadius.circular(13),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.25)),
      ),
      child: const Icon(
        Icons.eco_rounded,
        color: AppColors.primaryDark,
        size: 22,
      ),
    );
  }
}

class _NotificationBellButton extends StatefulWidget {
  const _NotificationBellButton({
    required this.unreadCount,
    required this.onPressed,
  });

  final int unreadCount;
  final VoidCallback onPressed;

  @override
  State<_NotificationBellButton> createState() => _NotificationBellButtonState();
}

class _NotificationBellButtonState extends State<_NotificationBellButton> {
  bool _hovered = false;

  @override
  Widget build(BuildContext context) {
    return MouseRegion(
      cursor: SystemMouseCursors.click,
      onEnter: (_) => setState(() => _hovered = true),
      onExit: (_) => setState(() => _hovered = false),
      child: Semantics(
        button: true,
        label: widget.unreadCount > 0
            ? 'Notifications, ${widget.unreadCount} unread'
            : 'Notifications',
        child: GestureDetector(
          onTap: widget.onPressed,
          child: AnimatedContainer(
            duration: const Duration(milliseconds: 160),
            curve: Curves.easeOut,
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: _hovered ? AppColors.surface : AppColors.background,
              borderRadius: BorderRadius.circular(13),
              border: Border.all(
                color: _hovered
                    ? AppColors.primary.withValues(alpha: 0.35)
                    : AppColors.creamBorder,
              ),
            ),
            child: Stack(
              alignment: Alignment.center,
              children: [
                Icon(
                  Icons.notifications_outlined,
                  size: 21,
                  color: _hovered ? AppColors.primaryDark : AppColors.charcoal,
                ),
                if (widget.unreadCount > 0)
                  Positioned(
                    top: 9,
                    right: 9,
                    child: Container(
                      width: 9,
                      height: 9,
                      decoration: BoxDecoration(
                        color: AppColors.accent,
                        shape: BoxShape.circle,
                        border: Border.all(color: AppColors.cream, width: 1.5),
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
