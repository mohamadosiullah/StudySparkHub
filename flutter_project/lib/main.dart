import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'package:go_router/go_router.dart';
import 'package:firebase_core/firebase_core.dart';

import 'firebase_options.dart';
import 'theme/app_theme.dart';
import 'providers/auth_provider.dart';
import 'providers/notes_provider.dart';

import 'screens/splash_screen.dart';
import 'screens/auth/login_screen.dart';
import 'screens/auth/register_screen.dart';
import 'screens/home_screen.dart';
import 'screens/upload_note_screen.dart';
import 'screens/profile_screen.dart';
import 'screens/note_detail_screen.dart';
import 'screens/browse_screen.dart';
import 'screens/admin/admin_dashboard_screen.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  
  // Initialize Firebase (wrapped in a try-catch so the app still boots if users haven't replaced keys yet)
  try {
    await Firebase.initializeApp(
      options: DefaultFirebaseOptions.currentPlatform,
    );
  } catch (e) {
    debugPrint('Firebase initialization warning: $e. Verify your credentials in firebase_options.dart.');
  }

  runApp(const StudySparkApp());
}

// Custom Transition Utility: Fade + Slide Up over 300ms
CustomTransitionPage<T> buildPageWithTransition<T>({
  required ValueKey<String> key,
  required Widget child,
}) {
  return CustomTransitionPage<T>(
    key: key,
    child: child,
    transitionsBuilder: (context, animation, secondaryAnimation, child) {
      return FadeTransition(
        opacity: animation,
        child: SlideTransition(
          position: Tween<Offset>(
            begin: const Offset(0.0, 0.05),
            end: Offset.zero,
          ).animate(CurvedAnimation(
            parent: animation,
            curve: Curves.easeOutCubic,
          )),
          child: child,
        ),
      );
    },
    transitionDuration: const Duration(milliseconds: 300),
  );
}

class StudySparkApp extends StatelessWidget {
  const StudySparkApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => AuthProvider()),
        ChangeNotifierProvider(create: (_) => NotesProvider()),
      ],
      child: Builder(
        builder: (context) {
          final authProvider = Provider.of<AuthProvider>(context, listen: false);
          
          final GoRouter router = GoRouter(
            initialLocation: '/splash',
            redirect: (context, state) {
              final loggedIn = authProvider.isAuthenticated;
              final isLoggingIn = state.matchedLocation == '/login' || state.matchedLocation == '/register' || state.matchedLocation == '/splash';

              if (!loggedIn) {
                return isLoggingIn ? null : '/login';
              }

              // If logged in and trying to go to login or splash, redirect to home or admin
              if (loggedIn && isLoggingIn) {
                return authProvider.isAdmin ? '/admin' : '/home';
              }

              return null;
            },
            routes: [
              GoRoute(
                path: '/splash',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const SplashScreen(),
                ),
              ),
              GoRoute(
                path: '/login',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const LoginScreen(),
                ),
              ),
              GoRoute(
                path: '/register',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const RegisterScreen(),
                ),
              ),
              GoRoute(
                path: '/home',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const HomeScreen(),
                ),
              ),
              GoRoute(
                path: '/admin',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const AdminDashboardScreen(),
                ),
              ),
              GoRoute(
                path: '/upload',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const UploadNoteScreen(showBackButton: true),
                ),
              ),
              GoRoute(
                path: '/profile',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const ProfileScreen(showBackButton: true),
                ),
              ),
              GoRoute(
                path: '/browse',
                pageBuilder: (context, state) => buildPageWithTransition(
                  key: state.pageKey,
                  child: const BrowseScreen(showHeader: true),
                ),
              ),
              GoRoute(
                path: '/note-detail/:id',
                pageBuilder: (context, state) {
                  final id = state.pathParameters['id'] ?? '';
                  return buildPageWithTransition(
                    key: state.pageKey,
                    child: NoteDetailScreen(noteId: id),
                  );
                },
              ),
            ],
          );

          return MaterialApp.router(
            title: 'StudySpark',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.darkTheme,
            routerConfig: router,
          );
        },
      ),
    );
  }
}
