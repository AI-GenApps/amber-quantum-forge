/// The WebSocket the relay connection talks through (epic 33, milestone 7),
/// behind a small interface so tests drive the connection with a fake and
/// production wraps `web_socket_channel`.
library;

import 'dart:async';

import 'package:web_socket_channel/io.dart';
import 'package:web_socket_channel/web_socket_channel.dart';

/// One open (or opening) relay socket. Never throws after construction: a
/// failure to open completes [opened] with an error, and any later failure
/// simply ends [frames].
abstract interface class LudoRelaySocket {
  /// Completes once the socket is open; completes with an error when it
  /// could not be opened.
  Future<void> get opened;

  /// Text frames the relay sends. Ends when the socket closes, for whatever
  /// reason; never emits an error.
  Stream<String> get frames;

  /// Sends one text frame. Ignored once the socket is closed.
  void send(String text);

  /// Closes the socket. Safe to call more than once.
  void close();
}

/// Opens a socket to [url], offering [protocols].
typedef LudoRelaySocketFactory = LudoRelaySocket Function(
  Uri url,
  List<String> protocols,
);

/// Production [LudoRelaySocket] over `web_socket_channel`.
final class ChannelLudoRelaySocket implements LudoRelaySocket {
  ChannelLudoRelaySocket._(this._channel) {
    // A failed open reaches `ready` and the stream; the connection reads it
    // through `opened`, so neither may surface as an unhandled error.
    unawaited(_channel.ready.then<void>((_) {}, onError: (Object _) {}));
    _channel.stream.listen(
      (data) {
        if (data is String && !_frames.isClosed) _frames.add(data);
      },
      onError: (Object _) {},
      onDone: () {
        if (!_frames.isClosed) unawaited(_frames.close());
      },
    );
  }

  /// Connects to [url] offering [protocols].
  factory ChannelLudoRelaySocket.connect(Uri url, List<String> protocols) {
    return ChannelLudoRelaySocket._(
      IOWebSocketChannel.connect(url, protocols: protocols),
    );
  }

  final WebSocketChannel _channel;
  final _frames = StreamController<String>();

  @override
  Future<void> get opened => _channel.ready;

  @override
  Stream<String> get frames => _frames.stream;

  @override
  void send(String text) {
    if (_frames.isClosed) return;
    try {
      _channel.sink.add(text);
    } on Object {
      // The socket died between the check and the write: the close that
      // follows ends [frames].
    }
  }

  @override
  void close() {
    try {
      unawaited(
        _channel.sink.close().then<void>((_) {}, onError: (Object _) {}),
      );
    } on Object {
      // Already gone.
    }
    if (!_frames.isClosed) unawaited(_frames.close());
  }
}

/// The production [LudoRelaySocketFactory].
LudoRelaySocket openLudoRelaySocket(Uri url, List<String> protocols) =>
    ChannelLudoRelaySocket.connect(url, protocols);
