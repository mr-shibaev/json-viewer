ZIP := dist/json-viewer.zip

.PHONY: help install test e2e check build clean

help: ## Show this list
	@awk -F ':.*## ' '/^[a-z0-9]+:.*## / {printf "make %-8s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install Playwright and Chromium for the browser tests
	npm ci
	npx playwright install chromium

test: ## Run unit tests
	node --test

e2e: ## Run browser tests
	npx playwright test

check: test e2e ## Run all tests

build: ## Pack the extension for the Chrome Web Store
	mkdir -p $(dir $(ZIP))
	rm -f $(ZIP)
	zip -rqX $(ZIP) manifest.json _locales src options icons -x icons/icon.svg '*.DS_Store'
	@echo $(ZIP)

clean: ## Remove build and test output
	rm -rf dist test-results playwright-report
