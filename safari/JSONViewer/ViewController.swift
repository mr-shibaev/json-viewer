//
//  ViewController.swift
//  JSONViewer
//
//  Created by mr. Shibaev on 28/12/2026.
//

import Cocoa
import SafariServices
import StoreKit
import WebKit

let extensionBundleIdentifier = "dev.shibaev.jsonviewer.Extension"

// The donation: a purchase that can be made again and again. It is made in App Store Connect under this name.
let coffeeIdentifier = "dev.shibaev.jsonviewer.coffee"

class ViewController: NSViewController, WKNavigationDelegate, WKScriptMessageHandler {

    @IBOutlet var webView: WKWebView!

    var coffee: Product?

    override func viewDidLoad() {
        super.viewDidLoad()

        // A purchase that ended outside this window, such as one a parent approved later, is closed here.
        Task {
            for await update in Transaction.updates {
                if case .verified(let transaction) = update {
                    await transaction.finish()
                }
            }
        }

        self.webView.navigationDelegate = self

        self.webView.configuration.userContentController.add(self, name: "controller")

        self.webView.loadFileURL(Bundle.main.url(forResource: "Main", withExtension: "html")!, allowingReadAccessTo: Bundle.main.resourceURL!)
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        SFSafariExtensionManager.getStateOfSafariExtension(withIdentifier: extensionBundleIdentifier) { (state, error) in
            guard let state = state, error == nil else {
                // Insert code to inform the user that something went wrong.
                return
            }

            DispatchQueue.main.async {
                if #available(macOS 13, *) {
                    webView.evaluateJavaScript("show(\(state.isEnabled), true)")
                } else {
                    webView.evaluateJavaScript("show(\(state.isEnabled), false)")
                }
            }
        }

#if DIRECT
        // The app from Homebrew (make brew) is not from the App Store and has no purchase: its button opens the donation page.
        webView.evaluateJavaScript("offer()")
#else
        // The button is shown only when the App Store knows the purchase and gives its price.
        Task {
            guard let product = try? await Product.products(for: [coffeeIdentifier]).first else {
                return
            }
            self.coffee = product
            let price = String(data: try! JSONEncoder().encode(product.displayPrice), encoding: .utf8)!
            _ = try? await webView.evaluateJavaScript("offer(\(price))")
        }
#endif
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        if (message.body as! String == "donate") {
#if DIRECT
            NSWorkspace.shared.open(URL(string: "https://buymeacoffee.com/shibaev")!)
#else
            Task {
                guard let coffee = self.coffee,
                      case .success(.verified(let transaction))? = try? await coffee.purchase() else {
                    return
                }
                await transaction.finish()
                _ = try? await self.webView.evaluateJavaScript("thank()")
            }
#endif
            return
        }

        if (message.body as! String != "open-preferences") {
            return;
        }

        SFSafariApplication.showPreferencesForExtension(withIdentifier: extensionBundleIdentifier) { error in
            DispatchQueue.main.async {
                NSApplication.shared.terminate(nil)
            }
        }
    }

}
