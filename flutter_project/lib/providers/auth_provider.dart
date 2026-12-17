import 'package:flutter/material.dart';
import 'package:firebase_auth/firebase_auth.dart';
import '../services/auth_service.dart';

class AuthProvider extends ChangeNotifier {
  final AuthService _authService = AuthService();
  User? _user;
  Map<String, dynamic>? _userData;
  bool _isLoading = false;

  AuthProvider() {
    // Listen for auth changes and load user data immediately
    _authService.authStateChanges.listen((User? user) async {
      _user = user;
      if (user != null) {
        try {
          _userData = await _authService.getUserData(user.uid);
        } catch (e) {
          _userData = null;
        }
      } else {
        _userData = null;
      }
      notifyListeners();
    });
  }

  // Getters
  User? get user => _user;
  Map<String, dynamic>? get userData => _userData;
  bool get isAuthenticated => _user != null;
  bool get isLoading => _isLoading;
  
  String get userRole => _userData?['role'] ?? 'student';
  bool get isAdmin => userRole == 'admin';
  String get userClassId => _userData?['classId'] ?? 'default';

  void setLoading(bool loading) {
    _isLoading = loading;
    notifyListeners();
  }

  // Sign In
  Future<void> signIn(String email, String password) async {
    setLoading(true);
    try {
      UserCredential creds = await _authService.signInWithEmail(email, password);
      _user = creds.user;
      if (_user != null) {
        _userData = await _authService.getUserData(_user!.uid);
      }
    } catch (e) {
      rethrow;
    } finally {
      setLoading(false);
    }
  }

  // Google Sign In
  Future<void> signInWithGoogle() async {
    setLoading(true);
    try {
      UserCredential creds = await _authService.signInWithGoogle();
      _user = creds.user;
      if (_user != null) {
        _userData = await _authService.getUserData(_user!.uid);
      }
    } catch (e) {
      rethrow;
    } finally {
      setLoading(false);
    }
  }

  // Register
  Future<void> register({
    required String name,
    required String email,
    required String password,
    required String classId,
  }) async {
    setLoading(true);
    try {
      UserCredential creds = await _authService.registerWithEmail(
        name: name,
        email: email,
        password: password,
        classId: classId,
      );
      _user = creds.user;
      if (_user != null) {
        _userData = await _authService.getUserData(_user!.uid);
      }
    } catch (e) {
      rethrow;
    } finally {
      setLoading(false);
    }
  }

  // Sign Out
  Future<void> signOut() async {
    setLoading(true);
    try {
      await _authService.signOut();
      _user = null;
      _userData = null;
    } catch (e) {
      rethrow;
    } finally {
      setLoading(false);
    }
  }

  // Refresh User Data (e.g. after uploading a note and incrementing count)
  Future<void> refreshUserData() async {
    if (_user != null) {
      try {
        _userData = await _authService.getUserData(_user!.uid);
        notifyListeners();
      } catch (_) {}
    }
  }
}
