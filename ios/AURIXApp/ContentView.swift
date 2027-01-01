import SwiftUI
import WebKit

private let aurixURL = URL(string: "https://fo4ex.github.io/Aurix/")!

struct ContentView: View {
    @State private var webView: WKWebView?
    @State private var isLoading = true
    @State private var loadFailed = false

    var body: some View {
        ZStack {
            Color.black.ignoresSafeArea()
            VStack(spacing: 0) {
                HStack(spacing: 10) {
                    Image(systemName: "waveform")
                        .font(.system(size: 20, weight: .bold))
                        .foregroundStyle(.white)
                    Text("AURIX")
                        .font(.system(size: 20, weight: .heavy, design: .rounded))
                        .tracking(2)
                        .foregroundStyle(.white)
                    Spacer()
                    if isLoading {
                        ProgressView().tint(.white)
                    }
                    Button {
                        webView?.reload()
                    } label: {
                        Image(systemName: "arrow.clockwise")
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundStyle(.white)
                            .padding(9)
                            .background(Color.white.opacity(0.12), in: Circle())
                    }
                    .accessibilityLabel("Обновить")
                }
                .padding(.horizontal, 16)
                .padding(.vertical, 12)
                .background(Color.black)

                ZStack {
                    WebView(url: aurixURL, webView: $webView, isLoading: $isLoading, loadFailed: $loadFailed)
                        .background(Color.black)
                    if loadFailed {
                        VStack(spacing: 12) {
                            Image(systemName: "wifi.exclamationmark")
                                .font(.system(size: 34))
                            Text("Не удалось загрузить AURIX")
                                .font(.headline)
                            Text("Проверь подключение к интернету и попробуй ещё раз.")
                                .font(.subheadline)
                                .multilineTextAlignment(.center)
                                .foregroundStyle(.white.opacity(0.7))
                            Button("Повторить") { webView?.reload() }
                                .buttonStyle(.borderedProminent)
                                .tint(.white)
                                .foregroundStyle(.black)
                        }
                        .padding(28)
                        .foregroundStyle(.white)
                    }
                }
            }
        }
        .ignoresSafeArea(edges: .bottom)
    }
}

private struct WebView: UIViewRepresentable {
    let url: URL
    @Binding var webView: WKWebView?
    @Binding var isLoading: Bool
    @Binding var loadFailed: Bool

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        let view = WKWebView(frame: .zero, configuration: configuration)
        view.isOpaque = false
        view.backgroundColor = .black
        view.scrollView.backgroundColor = .black
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.navigationDelegate = context.coordinator
        webView = view
        view.load(URLRequest(url: url, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 30))
        return view
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}

    func makeCoordinator() -> Coordinator {
        Coordinator(isLoading: $isLoading, loadFailed: $loadFailed)
    }

    final class Coordinator: NSObject, WKNavigationDelegate {
        @Binding var isLoading: Bool
        @Binding var loadFailed: Bool

        init(isLoading: Binding<Bool>, loadFailed: Binding<Bool>) {
            _isLoading = isLoading
            _loadFailed = loadFailed
        }

        func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
            isLoading = true
            loadFailed = false
        }

        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            isLoading = false
            loadFailed = false
        }

        func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
            isLoading = false
            loadFailed = true
        }

        func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
            isLoading = false
            loadFailed = true
        }
    }
}
