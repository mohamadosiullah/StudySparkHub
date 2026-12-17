import 'package:firebase_auth/firebase_auth.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:google_sign_in/google_sign_in.dart';

class AuthService {
  final FirebaseAuth _auth = FirebaseAuth.instance;
  final FirebaseFirestore _db = FirebaseFirestore.instance;
  final GoogleSignIn _googleSignIn = GoogleSignIn();

  // Stream of auth state changes (used by router / state management)
  Stream<User?> get authStateChanges => _auth.authStateChanges();

  // Get the currently logged in user
  User? getCurrentUser() {
    return _auth.currentUser;
  }

  // Sign in with Email and Password
  Future<UserCredential> signInWithEmail(String email, String password) async {
    try {
      UserCredential userCredential = await _auth.signInWithEmailAndPassword(
        email: email,
        password: password,
      );
      return userCredential;
    } catch (e) {
      rethrow;
    }
  }

  // Sign in with Google (Web Compatible)
  Future<UserCredential> signInWithGoogle() async {
    try {
      final GoogleSignInAccount? googleUser = await _googleSignIn.signIn();
      if (googleUser == null) {
        throw FirebaseAuthException(
          code: 'ERROR_ABORTED_BY_USER',
          message: 'Google sign-in aborted by user',
        );
      }

      final GoogleSignInAuthentication googleAuth = await googleUser.authentication;
      final OAuthCredential credential = GoogleAuthProvider.credential(
        accessToken: googleAuth.accessToken,
        idToken: googleAuth.idToken,
      );

      UserCredential userCredential = await _auth.signInWithCredential(credential);
      
      // If the user document doesn't exist, create it with default student role
      if (userCredential.user != null) {
        final doc = await _db.collection('users').doc(userCredential.user!.uid).get();
        if (!doc.exists) {
          await _db.collection('users').doc(userCredential.user!.uid).set({
            'name': userCredential.user!.displayName ?? 'Student',
            'email': userCredential.user!.email ?? '',
            'role': 'student',
            'classId': 'default', // Default class or allow selection later
            'totalUploads': 0,
            'createdAt': FieldValue.serverTimestamp(),
          });
        }
      }

      return userCredential;
    } catch (e) {
      rethrow;
    }
  }

  // Register with Email and Password
  Future<UserCredential> registerWithEmail({
    required String name,
    required String email,
    required String password,
    required String classId,
  }) async {
    try {
      // 1. Create Auth user
      UserCredential userCredential = await _auth.createUserWithEmailAndPassword(
        email: email,
        password: password,
      );

      if (userCredential.user != null) {
        // 2. Set display name in Auth
        await userCredential.user!.updateDisplayName(name);

        // 3. Create document in Firestore /users/{uid}
        await _db.collection('users').doc(userCredential.user!.uid).set({
          'name': name,
          'email': email,
          'role': 'student', // default role
          'classId': classId,
          'totalUploads': 0,
          'createdAt': FieldValue.serverTimestamp(),
        });
      }

      return userCredential;
    } catch (e) {
      rethrow;
    }
  }

  // Sign out
  Future<void> signOut() async {
    try {
      await _googleSignIn.signOut();
      await _auth.signOut();
    } catch (e) {
      rethrow;
    }
  }

  // Get user profile data from Firestore
  Future<Map<String, dynamic>> getUserData(String uid) async {
    try {
      DocumentSnapshot doc = await _db.collection('users').doc(uid).get();
      if (doc.exists && doc.data() != null) {
        return doc.data() as Map<String, dynamic>;
      }
      throw Exception('User document not found in Firestore.');
    } catch (e) {
      rethrow;
    }
  }
}
