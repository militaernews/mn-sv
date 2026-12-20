# Build the MilitärNews research papers.
# Tectonic fetches the TeX packages on demand; override TECTONIC to use
# another engine wrapper, e.g. make TECTONIC=latexmk.
TECTONIC ?= tectonic
PAPERS := newsmix viz mnchat framing audience fakenews retrieval

.PHONY: all clean
all: $(PAPERS:%=%.pdf)

%.pdf: %.tex mn-papers.sty
	$(TECTONIC) -X compile $<

clean:
	rm -f *.pdf *.aux *.log *.toc *.out *.xdv
