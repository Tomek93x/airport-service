# Repository Coverage

[Full report](https://htmlpreview.github.io/?https://github.com/Tomek93x/airport-service/blob/python-coverage-comment-action-data/htmlcov/index.html)

| Name                                         |    Stmts |     Miss |   Branch |   BrPart |   Cover |   Missing |
|--------------------------------------------- | -------: | -------: | -------: | -------: | ------: | --------: |
| airport/management/commands/seed\_demo.py    |       77 |        1 |       18 |        1 |     98% |       218 |
| airport/management/commands/wait\_for\_db.py |       33 |        1 |        8 |        1 |     95% |        40 |
| airport/models.py                            |       86 |        3 |        0 |        0 |     97% |     12-14 |
| airport/serializers.py                       |      126 |        0 |       16 |        1 |     99% | 212-\>223 |
| airport/views.py                             |      106 |        2 |       34 |        2 |     97% |121-122, 147-\>151 |
| airport\_api/settings.py                     |       51 |        6 |        4 |        2 |     85% |32, 218-222 |
| airport\_api/urls.py                         |       10 |        0 |        2 |        1 |     92% | 48-\>exit |
| **TOTAL**                                    |  **630** |   **13** |   **98** |    **8** | **97%** |           |

12 files skipped due to complete coverage.


## Setup coverage badge

Below are examples of the badges you can use in your main branch `README` file.

### Direct image

[![Coverage badge](https://raw.githubusercontent.com/Tomek93x/airport-service/python-coverage-comment-action-data/badge.svg)](https://htmlpreview.github.io/?https://github.com/Tomek93x/airport-service/blob/python-coverage-comment-action-data/htmlcov/index.html)

This is the one to use if your repository is private or if you don't want to customize anything.

### [Shields.io](https://shields.io) Json Endpoint

[![Coverage badge](https://img.shields.io/endpoint?url=https://raw.githubusercontent.com/Tomek93x/airport-service/python-coverage-comment-action-data/endpoint.json)](https://htmlpreview.github.io/?https://github.com/Tomek93x/airport-service/blob/python-coverage-comment-action-data/htmlcov/index.html)

Using this one will allow you to [customize](https://shields.io/endpoint) the look of your badge.
It won't work with private repositories. It won't be refreshed more than once per five minutes.

### [Shields.io](https://shields.io) Dynamic Badge

[![Coverage badge](https://img.shields.io/badge/dynamic/json?color=brightgreen&label=coverage&query=%24.message&url=https%3A%2F%2Fraw.githubusercontent.com%2FTomek93x%2Fairport-service%2Fpython-coverage-comment-action-data%2Fendpoint.json)](https://htmlpreview.github.io/?https://github.com/Tomek93x/airport-service/blob/python-coverage-comment-action-data/htmlcov/index.html)

This one will always be the same color. It won't work for private repos. I'm not even sure why we included it.

## What is that?

This branch is part of the
[python-coverage-comment-action](https://github.com/marketplace/actions/python-coverage-comment)
GitHub Action. All the files in this branch are automatically generated and may be
overwritten at any moment.