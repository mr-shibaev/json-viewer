ZIP := dist/json-viewer.zip
VERSION := $(shell node -p "require('./manifest.json').version")

.PHONY: help install lint test e2e check bench images build bump release clean

help: ## Show this list
	@awk -F ':.*## ' '/^[a-z0-9]+:.*## / {printf "make %-8s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

install: ## Install the tools for linting and browser tests
	npm ci
	npx playwright install chromium

lint: ## Check the code with ESLint
	npx eslint .

test: ## Run unit tests
	node --test

e2e: ## Run browser tests
	npx playwright test

check: lint test e2e ## Run the linter and all tests

bench: ## Measure speed: the JSON code in Node, then the viewer in Chromium
	node --expose-gc bench/format.js
	npx playwright test -c bench

images: ## Draw the icons, the promo tile and the screenshots in static/
	npx playwright test -c static

build: ## Pack the extension for the Chrome Web Store
	mkdir -p $(dir $(ZIP))
	rm -f $(ZIP)
	zip -rqX $(ZIP) manifest.json _locales src options static/icons -x static/icons/icon.svg '*.DS_Store'
	@echo $(ZIP)

bump: ## Set a new version: make bump V=1.2.3
	@test -n "$(V)" || { echo "usage: make bump V=1.2.3"; exit 1; }
	npm version $(V) --no-git-tag-version --allow-same-version
	sed -i.bak -E 's/"version": "[^"]+"/"version": "$(V)"/' manifest.json && rm manifest.json.bak

release: ## Tag the current version and push the tag; GitHub then builds the release
	git tag v$(VERSION)
	git push origin v$(VERSION)

clean: ## Remove build and test output
	rm -rf dist test-results playwright-report
